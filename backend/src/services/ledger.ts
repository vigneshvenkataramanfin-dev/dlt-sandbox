import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import {
  InsufficientBalanceError,
  InvalidAccountError,
  NotFoundError,
} from "../errors";

type Tx = Prisma.TransactionClient;

const SETTLEMENT_TYPES = ["RTGS", "NET_SETTLEMENT"] as const;
export type SettlementType = (typeof SETTLEMENT_TYPES)[number];

export interface CreateTransactionInput {
  sourceAccountId: number;
  destinationAccountId: number;
  amount: number;
  settlementType: SettlementType;
  actor?: string;
}

async function loadTransferAccounts(
  tx: Tx,
  sourceAccountId: number,
  destinationAccountId: number,
) {
  if (sourceAccountId === destinationAccountId) {
    throw new InvalidAccountError(
      "Source and destination accounts must be different",
    );
  }

  const [source, destination] = await Promise.all([
    tx.account.findUnique({ where: { id: sourceAccountId } }),
    tx.account.findUnique({ where: { id: destinationAccountId } }),
  ]);

  if (!source) throw new NotFoundError(`Account ${sourceAccountId} not found`);
  if (!destination) throw new NotFoundError(`Account ${destinationAccountId} not found`);
  if (source.status !== "ACTIVE") {
    throw new InvalidAccountError(`Source account ${source.id} is ${source.status}`);
  }
  if (destination.status !== "ACTIVE") {
    throw new InvalidAccountError(`Destination account ${destination.id} is ${destination.status}`);
  }
  if (source.currency !== destination.currency) {
    throw new InvalidAccountError(
      `Currency mismatch: source is ${source.currency}, destination is ${destination.currency}`,
    );
  }

  return { source, destination };
}

/**
 * Debits the source, credits the destination, and marks the transaction
 * SETTLED — or marks it FAILED without moving money if the source balance
 * no longer covers it. Re-checks the balance here (not just at creation
 * time) because NET_SETTLEMENT transactions can sit pending for a while
 * before a batch actually applies them.
 */
async function settleTransaction(
  tx: Tx,
  transactionId: number,
  actor: string,
  settlementBatchId?: number,
) {
  const transaction = await tx.transaction.findUnique({ where: { id: transactionId } });
  if (!transaction) throw new NotFoundError(`Transaction ${transactionId} not found`);
  if (transaction.status !== "PENDING") return transaction;

  const source = await tx.account.findUnique({ where: { id: transaction.sourceAccountId } });
  const destination = await tx.account.findUnique({ where: { id: transaction.destinationAccountId } });
  if (!source || !destination) {
    throw new NotFoundError("Account involved in transaction no longer exists");
  }

  if (source.balance < transaction.amount) {
    const failed = await tx.transaction.update({
      where: { id: transaction.id },
      data: { status: "FAILED", settlementBatchId: settlementBatchId ?? null },
    });
    await tx.auditEvent.create({
      data: {
        entityType: "TRANSACTION",
        action: "FAILED",
        actor,
        transactionId: transaction.id,
        settlementBatchId,
        metadata: {
          reason: "insufficient_balance_at_settlement",
          required: transaction.amount,
          available: source.balance,
        },
      },
    });
    return failed;
  }

  const debited = await tx.account.update({
    where: { id: source.id },
    data: { balance: { decrement: transaction.amount } },
  });
  await tx.auditEvent.create({
    data: {
      entityType: "ACCOUNT",
      action: "BALANCE_UPDATED",
      actor,
      accountId: source.id,
      transactionId: transaction.id,
      settlementBatchId,
      balanceBefore: source.balance,
      balanceAfter: debited.balance,
    },
  });

  const credited = await tx.account.update({
    where: { id: destination.id },
    data: { balance: { increment: transaction.amount } },
  });
  await tx.auditEvent.create({
    data: {
      entityType: "ACCOUNT",
      action: "BALANCE_UPDATED",
      actor,
      accountId: destination.id,
      transactionId: transaction.id,
      settlementBatchId,
      balanceBefore: destination.balance,
      balanceAfter: credited.balance,
    },
  });

  const settled = await tx.transaction.update({
    where: { id: transaction.id },
    data: {
      status: "SETTLED",
      settledAt: new Date(),
      settlementBatchId: settlementBatchId ?? null,
    },
  });
  await tx.auditEvent.create({
    data: {
      entityType: "TRANSACTION",
      action: "SETTLED",
      actor,
      transactionId: transaction.id,
      settlementBatchId,
    },
  });

  return settled;
}

export async function createTransaction(input: CreateTransactionInput) {
  const actor = input.actor ?? "api";

  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    throw new InvalidAccountError("Amount must be a positive integer (minor units)");
  }
  if (!SETTLEMENT_TYPES.includes(input.settlementType)) {
    throw new InvalidAccountError(`settlementType must be one of ${SETTLEMENT_TYPES.join(", ")}`);
  }

  return prisma.$transaction(async (tx) => {
    const { source } = await loadTransferAccounts(
      tx,
      input.sourceAccountId,
      input.destinationAccountId,
    );

    if (source.balance < input.amount) {
      throw new InsufficientBalanceError(
        `Account ${source.id} has insufficient balance (${source.balance} < ${input.amount})`,
      );
    }

    const transaction = await tx.transaction.create({
      data: {
        sourceAccountId: input.sourceAccountId,
        destinationAccountId: input.destinationAccountId,
        amount: input.amount,
        settlementType: input.settlementType,
        status: "PENDING",
      },
    });

    await tx.auditEvent.create({
      data: {
        entityType: "TRANSACTION",
        action: "CREATED",
        actor,
        transactionId: transaction.id,
        metadata: {
          sourceAccountId: input.sourceAccountId,
          destinationAccountId: input.destinationAccountId,
          amount: input.amount,
          settlementType: input.settlementType,
        },
      },
    });

    if (input.settlementType === "RTGS") {
      return settleTransaction(tx, transaction.id, actor);
    }

    return transaction;
  });
}

export async function runSettlementBatch(actor = "system:settlement") {
  return prisma.$transaction(async (tx) => {
    const pending = await tx.transaction.findMany({
      where: { settlementType: "NET_SETTLEMENT", status: "PENDING" },
      orderBy: { createdAt: "asc" },
    });

    if (pending.length === 0) {
      return { batch: null, processed: 0, settled: 0, failed: 0, transactions: [] };
    }

    const batch = await tx.settlementBatch.create({
      data: { status: "SETTLING" },
    });
    await tx.auditEvent.create({
      data: {
        entityType: "SETTLEMENT_BATCH",
        action: "CREATED",
        actor,
        settlementBatchId: batch.id,
        metadata: { pendingCount: pending.length },
      },
    });

    const results = [];
    for (const t of pending) {
      results.push(await settleTransaction(tx, t.id, actor, batch.id));
    }

    const settled = results.filter((r) => r.status === "SETTLED").length;
    const failed = results.filter((r) => r.status === "FAILED").length;

    const finishedBatch = await tx.settlementBatch.update({
      where: { id: batch.id },
      data: { status: "SETTLED", windowEnd: new Date(), settledAt: new Date() },
    });
    await tx.auditEvent.create({
      data: {
        entityType: "SETTLEMENT_BATCH",
        action: "SETTLED",
        actor,
        settlementBatchId: batch.id,
        metadata: { settled, failed, totalProcessed: results.length },
      },
    });

    return { batch: finishedBatch, processed: results.length, settled, failed, transactions: results };
  });
}

export async function listInstitutions() {
  return prisma.institution.findMany({
    include: { accounts: true },
    orderBy: { name: "asc" },
  });
}

export async function getTransaction(transactionId: number) {
  const transaction = await prisma.transaction.findUnique({ where: { id: transactionId } });
  if (!transaction) throw new NotFoundError(`Transaction ${transactionId} not found`);
  return transaction;
}

export async function getAccountWithHistory(accountId: number, historyLimit = 20) {
  const account = await prisma.account.findUnique({
    where: { id: accountId },
    include: { institution: true },
  });
  if (!account) throw new NotFoundError(`Account ${accountId} not found`);

  const transactions = await prisma.transaction.findMany({
    where: {
      OR: [{ sourceAccountId: accountId }, { destinationAccountId: accountId }],
    },
    orderBy: { createdAt: "desc" },
    take: historyLimit,
  });

  return { account, transactions };
}

export interface ListTransactionsFilters {
  status?: string;
  institutionId?: number;
  from?: Date;
  to?: Date;
  limit?: number;
}

export async function listTransactions(filters: ListTransactionsFilters) {
  const { status, institutionId, from, to, limit = 50 } = filters;

  return prisma.transaction.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(institutionId
        ? {
            OR: [
              { sourceAccount: { institutionId } },
              { destinationAccount: { institutionId } },
            ],
          }
        : {}),
      ...(from || to
        ? {
            createdAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export interface ListAuditFilters {
  entityType?: string;
  accountId?: number;
  transactionId?: number;
  institutionId?: number;
  settlementBatchId?: number;
  limit?: number;
}

export async function listAuditEvents(filters: ListAuditFilters) {
  const { entityType, accountId, transactionId, institutionId, settlementBatchId, limit = 100 } = filters;

  return prisma.auditEvent.findMany({
    where: {
      ...(entityType ? { entityType } : {}),
      ...(accountId ? { accountId } : {}),
      ...(transactionId ? { transactionId } : {}),
      ...(institutionId ? { institutionId } : {}),
      ...(settlementBatchId ? { settlementBatchId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}
