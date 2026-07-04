export type AccountStatus = "ACTIVE" | "FROZEN" | "CLOSED";
export type TransactionStatus = "PENDING" | "SETTLED" | "FAILED";
export type SettlementType = "RTGS" | "NET_SETTLEMENT";
export type SettlementBatchStatus = "OPEN" | "SETTLING" | "SETTLED" | "FAILED";
export type AuditEntityType = "INSTITUTION" | "ACCOUNT" | "TRANSACTION" | "SETTLEMENT_BATCH";

export interface Account {
  id: number;
  institutionId: number;
  balance: number; // minor units
  currency: string;
  status: AccountStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Institution {
  id: number;
  name: string;
  routingCode: string;
  reserveBalance: number; // minor units
  createdAt: string;
  updatedAt: string;
}

export interface InstitutionWithAccounts extends Institution {
  accounts: Account[];
}

export interface Transaction {
  id: number;
  sourceAccountId: number;
  destinationAccountId: number;
  amount: number; // minor units
  status: TransactionStatus;
  settlementType: SettlementType;
  settlementBatchId: number | null;
  createdAt: string;
  settledAt: string | null;
}

export interface AuditEvent {
  id: number;
  entityType: AuditEntityType;
  action: string;
  actor: string;
  institutionId: number | null;
  accountId: number | null;
  transactionId: number | null;
  settlementBatchId: number | null;
  balanceBefore: number | null;
  balanceAfter: number | null;
  metadata: unknown;
  createdAt: string;
}

export interface SettlementBatch {
  id: number;
  status: SettlementBatchStatus;
  windowStart: string;
  windowEnd: string | null;
  settledAt: string | null;
  createdAt: string;
}

export interface BatchRunResult {
  batch: SettlementBatch | null;
  processed: number;
  settled: number;
  failed: number;
  transactions: Transaction[];
}
