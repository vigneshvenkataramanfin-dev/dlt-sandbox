import type {
  Account,
  AuditEvent,
  BatchRunResult,
  InstitutionWithAccounts,
  SettlementType,
  Transaction,
  TransactionStatus,
} from "../types";

class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const message = body?.error ?? `Request failed with status ${res.status}`;
    throw new ApiError(message, res.status, body?.details);
  }
  return body as T;
}

export function listInstitutions() {
  return request<InstitutionWithAccounts[]>("/institutions");
}

export function getAccount(id: number) {
  return request<{ account: Account; transactions: Transaction[] }>(`/accounts/${id}`);
}

export interface CreateTransactionInput {
  sourceAccountId: number;
  destinationAccountId: number;
  amount: number;
  settlementType: SettlementType;
}

export function createTransaction(input: CreateTransactionInput) {
  return request<Transaction>("/transactions", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function getTransaction(id: number) {
  return request<Transaction>(`/transactions/${id}`);
}

export interface ListTransactionsFilters {
  status?: TransactionStatus;
  institutionId?: number;
  from?: string;
  to?: string;
  limit?: number;
}

export function listTransactions(filters: ListTransactionsFilters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const query = params.toString();
  return request<Transaction[]>(`/transactions${query ? `?${query}` : ""}`);
}

export interface ListAuditFilters {
  transactionId?: number;
  settlementBatchId?: number;
  accountId?: number;
  institutionId?: number;
  entityType?: string;
  limit?: number;
}

export function listAuditEvents(filters: ListAuditFilters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const query = params.toString();
  return request<AuditEvent[]>(`/audit${query ? `?${query}` : ""}`);
}

export function runSettlementBatch() {
  return request<BatchRunResult>("/settlement-batches/run", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export { ApiError };
