# PRD — dlt-sandbox: Tokenized Deposit Ledger Sandbox

## 1. Summary

dlt-sandbox is a small full-stack application that simulates a tokenized
deposit ledger across multiple participant institutions — the kind of
system a bank consortium or fintech might use to model on-ledger deposit
balances and inter-institution transfers. It demonstrates two settlement
mechanics side by side: **RTGS** (real-time gross settlement — instant,
transaction-by-transaction) and **net settlement** (transactions queue up
and are applied together in a batch).

This is a **demo / portfolio project**, not production financial
infrastructure. It exists to show clear, correct handling of ledger
mechanics — balance integrity, atomicity, and an auditable trail — in a
small enough surface area to read end to end.

## 2. Goals

- Model a multi-institution deposit ledger with realistic entities:
  institutions, tokenized deposit accounts, transactions, settlement
  batches, and an audit log.
- Demonstrate both instant (RTGS) and deferred (net-settlement) transfer
  mechanics against the same account model.
- Guarantee the one invariant that actually matters in a ledger: **an
  account balance can never go negative**, and every balance change is
  traceable to an audit event.
- Be small and legible enough that a reviewer can read the whole
  transaction/settlement flow in one sitting.

## 3. Non-goals

- Not a production payments system — no auth, no multi-tenant isolation,
  no real settlement rail integration, no regulatory compliance features.
- No FX / currency conversion — a transfer requires matching currencies
  on both accounts.
- No concurrent-user access control — SQLite serializes writes, which is
  sufficient for a single-user demo but not a multi-user production
  deployment.
- No persistence guarantees beyond a local SQLite file — the database is
  disposable and expected to be reset between demos (see the runbook).

## 4. Core entities

| Entity | Purpose |
|---|---|
| `Institution` | A participant bank/entity — name, BIC/routing-style code, reserve balance. |
| `Account` | A tokenized deposit account owned by an `Institution` — balance, currency, status (`ACTIVE`/`FROZEN`/`CLOSED`). |
| `Transaction` | A transfer between two accounts — amount, status (`PENDING`/`SETTLED`/`FAILED`), settlement type (`RTGS`/`NET_SETTLEMENT`), timestamps. |
| `SettlementBatch` | Groups the `Transaction`s processed together in one net-settlement run. |
| `AuditEvent` | Append-only log of every state change — who (`actor`), what (`action`), when, and before/after balances where relevant. |

Full schema: [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma).

Design notes that shape the schema:
- Balances/amounts are stored as `Int` in minor units (cents), not
  `Decimal` — SQLite has no native decimal type, and integer-cents avoids
  floating-point rounding bugs in ledger math.
- Status/type fields are `String`, not Prisma `enum` — SQLite has no
  native enum support in Prisma. Allowed values are documented inline in
  the schema.

## 5. Key flows

1. **Browse the ledger** — see every institution, its accounts, and their
   live balances (Dashboard).
2. **Initiate a transfer** — pick a source and destination account, an
   amount, and a settlement type. RTGS settles immediately; net
   settlement queues the transaction as `PENDING` (Transfer page).
3. **Run a settlement batch** — process every pending net-settlement
   transaction atomically, see which settled vs. failed, and see the
   before/after balance for every account touched (Settlement page).
4. **Explore transaction history** — filter transactions by status,
   institution, or date range, then drill into any single transaction to
   see its full audit trail (Transactions page).

## 6. Functional requirements

### API (Express, see [`backend/src`](../backend/src))
- `POST /api/transactions` — validate accounts/balance, create as
  `PENDING`, then settle instantly (RTGS) or leave queued (net
  settlement).
- `POST /api/settlement-batches/run` — atomically process all pending
  net-settlement transactions into a new batch.
- `GET /api/accounts/:id` — balance + recent transaction history.
- `GET /api/transactions` (filterable by status/institution/date range)
  and `GET /api/transactions/:id`.
- `GET /api/audit` — the audit trail, filterable by entity/account/
  transaction/institution/batch.
- `GET /api/institutions` — institutions with nested accounts.

### Frontend (React + Vite, see [`frontend/src`](../frontend/src))
- Dashboard, Transfer, Transactions (+ per-transaction detail), and
  Settlement pages, described in §5 above.

## 7. Non-functional requirements

- **Balance integrity**: every debit/credit, status transition, and its
  `AuditEvent` write happen inside a single database transaction, so a
  failure anywhere rolls back cleanly. Balance is re-checked at
  settlement time (not just at creation), since a net-settlement transfer
  can sit pending long enough for an earlier batched transaction to drain
  the account first — in that case it's marked `FAILED`, never allowed to
  overdraw.
- **Auditability**: `AuditEvent` rows are never updated or deleted by the
  application — only created.
- **Testability**: the core ledger logic has automated test coverage
  (see the runbook) run against a real, ephemeral SQLite database rather
  than mocks.

## 8. Current status

Implemented: schema + migrations + seed data, the full API surface above,
and the four frontend pages. Backend test suite: 20/20 passing.

## 9. Possible next steps (not built)

- Authentication / per-institution access control.
- Multi-currency transfers with FX conversion.
- Real-time balance updates (WebSocket/SSE) instead of manual refresh.
- Pagination on the transaction/audit tables (currently capped by a
  `limit` query param, default a few dozen–100 rows).
- Swapping SQLite for Postgres to get native `Decimal`/`enum` support if
  this ever needed to run as a shared/persistent environment.
