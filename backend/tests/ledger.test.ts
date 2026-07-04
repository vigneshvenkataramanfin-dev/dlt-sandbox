import { beforeEach, describe, expect, it } from "vitest";
import { InsufficientBalanceError, InvalidAccountError } from "../src/errors";
import { createTransaction, runSettlementBatch } from "../src/services/ledger";
import { prisma } from "../src/db";
import { resetDb, seedInstitutionWithAccounts } from "./helpers";

beforeEach(async () => {
  await resetDb();
});

describe("createTransaction — RTGS", () => {
  it("settles instantly and updates both balances atomically", async () => {
    const { accounts } = await seedInstitutionWithAccounts("Bank A", "BANKA01", [
      { balance: 10_000 },
      { balance: 0 },
    ]);
    const [source, destination] = accounts;

    const txn = await createTransaction({
      sourceAccountId: source.id,
      destinationAccountId: destination.id,
      amount: 2_000,
      settlementType: "RTGS",
    });

    expect(txn.status).toBe("SETTLED");
    expect(txn.settledAt).not.toBeNull();

    const updatedSource = await prisma.account.findUniqueOrThrow({ where: { id: source.id } });
    const updatedDestination = await prisma.account.findUniqueOrThrow({ where: { id: destination.id } });
    expect(updatedSource.balance).toBe(8_000);
    expect(updatedDestination.balance).toBe(2_000);

    const events = await prisma.auditEvent.findMany({ where: { transactionId: txn.id } });
    expect(events.map((e) => e.action).sort()).toEqual(
      ["BALANCE_UPDATED", "BALANCE_UPDATED", "CREATED", "SETTLED"].sort(),
    );
  });

  it("rejects a transfer that exceeds the source balance without mutating anything", async () => {
    const { accounts } = await seedInstitutionWithAccounts("Bank B", "BANKB01", [
      { balance: 500 },
      { balance: 0 },
    ]);
    const [source, destination] = accounts;

    await expect(
      createTransaction({
        sourceAccountId: source.id,
        destinationAccountId: destination.id,
        amount: 1_000,
        settlementType: "RTGS",
      }),
    ).rejects.toBeInstanceOf(InsufficientBalanceError);

    const unchangedSource = await prisma.account.findUniqueOrThrow({ where: { id: source.id } });
    expect(unchangedSource.balance).toBe(500);
    expect(await prisma.transaction.count()).toBe(0);
    expect(await prisma.auditEvent.count()).toBe(0);
  });

  it("rejects transfers between the same account", async () => {
    const { accounts } = await seedInstitutionWithAccounts("Bank C", "BANKC01", [{ balance: 1_000 }]);

    await expect(
      createTransaction({
        sourceAccountId: accounts[0].id,
        destinationAccountId: accounts[0].id,
        amount: 100,
        settlementType: "RTGS",
      }),
    ).rejects.toBeInstanceOf(InvalidAccountError);
  });

  it("rejects transfers involving a non-active account", async () => {
    const { accounts } = await seedInstitutionWithAccounts("Bank D", "BANKD01", [
      { balance: 1_000 },
      { balance: 0, status: "FROZEN" },
    ]);

    await expect(
      createTransaction({
        sourceAccountId: accounts[0].id,
        destinationAccountId: accounts[1].id,
        amount: 100,
        settlementType: "RTGS",
      }),
    ).rejects.toBeInstanceOf(InvalidAccountError);
  });

  it("rejects transfers across mismatched currencies", async () => {
    const { accounts } = await seedInstitutionWithAccounts("Bank E", "BANKE01", [
      { balance: 1_000, currency: "USD" },
      { balance: 0, currency: "EUR" },
    ]);

    await expect(
      createTransaction({
        sourceAccountId: accounts[0].id,
        destinationAccountId: accounts[1].id,
        amount: 100,
        settlementType: "RTGS",
      }),
    ).rejects.toBeInstanceOf(InvalidAccountError);
  });
});

describe("createTransaction — NET_SETTLEMENT", () => {
  it("queues the transaction as pending without moving balances", async () => {
    const { accounts } = await seedInstitutionWithAccounts("Bank F", "BANKF01", [
      { balance: 10_000 },
      { balance: 0 },
    ]);
    const [source, destination] = accounts;

    const txn = await createTransaction({
      sourceAccountId: source.id,
      destinationAccountId: destination.id,
      amount: 3_000,
      settlementType: "NET_SETTLEMENT",
    });

    expect(txn.status).toBe("PENDING");
    expect(txn.settlementBatchId).toBeNull();

    const unchangedSource = await prisma.account.findUniqueOrThrow({ where: { id: source.id } });
    expect(unchangedSource.balance).toBe(10_000);
  });
});

describe("runSettlementBatch", () => {
  it("settles what it can and fails transactions that would overdraw the account — balances never go negative", async () => {
    const { accounts } = await seedInstitutionWithAccounts("Bank G", "BANKG01", [
      { balance: 10_000 },
      { balance: 0 },
    ]);
    const [source, destination] = accounts;

    const first = await createTransaction({
      sourceAccountId: source.id,
      destinationAccountId: destination.id,
      amount: 6_000,
      settlementType: "NET_SETTLEMENT",
    });
    const second = await createTransaction({
      sourceAccountId: source.id,
      destinationAccountId: destination.id,
      amount: 6_000,
      settlementType: "NET_SETTLEMENT",
    });

    const result = await runSettlementBatch("test:batch");

    expect(result.processed).toBe(2);
    expect(result.settled).toBe(1);
    expect(result.failed).toBe(1);

    const finalSource = await prisma.account.findUniqueOrThrow({ where: { id: source.id } });
    const finalDestination = await prisma.account.findUniqueOrThrow({ where: { id: destination.id } });
    expect(finalSource.balance).toBe(4_000);
    expect(finalSource.balance).toBeGreaterThanOrEqual(0);
    expect(finalDestination.balance).toBe(6_000);

    const refreshedFirst = await prisma.transaction.findUniqueOrThrow({ where: { id: first.id } });
    const refreshedSecond = await prisma.transaction.findUniqueOrThrow({ where: { id: second.id } });
    expect(refreshedFirst.status).toBe("SETTLED");
    expect(refreshedSecond.status).toBe("FAILED");
    expect(refreshedFirst.settlementBatchId).toBe(result.batch?.id);
    expect(refreshedSecond.settlementBatchId).toBe(result.batch?.id);
  });

  it("is a no-op when there are no pending net-settlement transactions", async () => {
    const result = await runSettlementBatch();
    expect(result.batch).toBeNull();
    expect(result.processed).toBe(0);
  });

  it("writes a balance-change AuditEvent for every leg of the settlement, in the same atomic operation", async () => {
    const { accounts } = await seedInstitutionWithAccounts("Bank H", "BANKH01", [
      { balance: 5_000 },
      { balance: 0 },
    ]);
    const [source, destination] = accounts;
    const txn = await createTransaction({
      sourceAccountId: source.id,
      destinationAccountId: destination.id,
      amount: 1_000,
      settlementType: "NET_SETTLEMENT",
    });

    await runSettlementBatch("test:audit");

    const events = await prisma.auditEvent.findMany({
      where: { transactionId: txn.id, action: "BALANCE_UPDATED" },
      orderBy: { id: "asc" },
    });
    expect(events).toHaveLength(2);
    expect(events[0].accountId).toBe(source.id);
    expect(events[0].balanceBefore).toBe(5_000);
    expect(events[0].balanceAfter).toBe(4_000);
    expect(events[1].accountId).toBe(destination.id);
    expect(events[1].balanceBefore).toBe(0);
    expect(events[1].balanceAfter).toBe(1_000);
  });
});
