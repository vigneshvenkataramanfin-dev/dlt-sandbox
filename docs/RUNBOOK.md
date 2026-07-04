# Runbook — Launch, Test, Demo, Cleanup

## Prerequisites

- Node.js 20+ and npm (check with `node -v`).
- From the repo root (`dlt-sandbox/`), install dependencies once with `npm install`.

## 1. Launch

```bash
npm run dev
```

This starts both apps concurrently (via `concurrently`, configured in the
root `package.json`):

- **Frontend**: http://localhost:5173
- **API**: http://localhost:4000 (set by `BACKEND_PORT` in
  `backend/.env`; the frontend proxies `/api/*` to it — see
  `frontend/vite.config.ts`)

You should see both `[frontend]` and `[backend]` log lines in the
terminal, ending with `Backend listening on http://localhost:4000` and
Vite's `ready in Xms`. Stop with `Ctrl+C`.

First time only — the database needs to exist before you can use the
app:

```bash
cd backend
npx prisma migrate dev
npx prisma db seed
cd ..
```

This creates `backend/prisma/dev.db` (gitignored, local-only) and seeds
it with 3 sample institutions and a handful of accounts each.

## 2. Automated tests

```bash
cd backend
npm test
```

Runs the vitest + supertest suite (20 tests) against a real, disposable
SQLite file (`backend/prisma/test.db`), not a mocked database — it's
created fresh and torn down automatically by the test run, so it never
touches your `dev.db`. Covers the balance-integrity logic (instant
settlement, insufficient-balance rejection, currency/status validation,
the case where two individually-affordable pending transfers together
would overdraw an account) and one smoke test per API route.

There's no frontend test suite yet — verify the UI manually per the demo
script below.

## 3. Demo script

A ~5 minute walkthrough that shows both settlement mechanics and the
audit trail:

1. **Dashboard** (`/`) — "Here are three participant banks, each with a
   few tokenized deposit accounts and live balances."
2. **Transfer** (`/transfer`) — pick a source and destination account,
   enter an amount, choose **RTGS**, submit.
   - Point out: the transaction shows `SETTLED` immediately, and the
     account balances in the dropdowns update right away.
3. **Transfer** again — same accounts (or different ones), choose **Net
   settlement** instead, submit.
   - Point out: it comes back `PENDING` — "queued, balances haven't
     moved yet."
4. **Settlement** (`/settlement`) — show the pending queue containing
   that transaction, click **Run settlement batch**.
   - Point out: the batch result shows processed/settled/failed counts
     and a before → after balance table for every account touched.
5. **Transactions** (`/transactions`) — filter by status or institution
   to show the explorer, then click **Audit trail →** on either
   transaction from above.
   - Point out: the audit trail shows the exact sequence —
     `TRANSACTION CREATED` → `ACCOUNT BALANCE_UPDATED` (×2) →
     `TRANSACTION SETTLED` — with the actor (`api` for the initial
     request, `system:settlement` for the batch run) and the before/after
     balance on each account event.

Optional: to demonstrate the balance-can't-go-negative guarantee live,
submit a transfer for more than an account's balance and show the
inline error (RTGS) — or queue two net-settlement transfers that
individually look affordable but together exceed the balance, then run
the batch and show one settles while the other is marked `FAILED`.

## 4. Cleaning up the database

The dev database is a disposable local file
(`backend/prisma/dev.db`, gitignored) — safe to delete and rebuild any
time, e.g. before a demo so the numbers match this document, or after
one to clear out test transactions.

**Reset to clean seed data:**

```bash
cd backend
rm -f prisma/dev.db prisma/dev.db-journal
npx prisma migrate deploy
npx prisma db seed
```

This drops all transactions/audit events/balance changes and restores
the original 3 institutions with their starting balances.

**Easiest option:** just come back to Claude and say something like
*"reset the dlt-sandbox dev database to clean seed data"* — that's the
exact sequence above, and it's been run this way throughout this
project's development.

If you ever want to wipe migration history too (rare — only if the
schema itself is being redesigned from scratch), also delete
`backend/prisma/migrations/` before running `npx prisma migrate dev
--name init` again. Don't do this if you just want fresh *data* — it's
only needed for a fresh *schema*.
