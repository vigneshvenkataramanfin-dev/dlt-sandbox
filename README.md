# dlt-sandbox

A full-stack sandbox project with a React frontend and an Express API backend.

## Architecture

```
dlt-sandbox/
├── frontend/   React + TypeScript app (Vite)
├── backend/    Express + TypeScript API (Prisma ORM, SQLite database)
└── package.json  root scripts to run both apps together
```

- **frontend** — Vite-powered React + TypeScript SPA. Talks to the backend over HTTP
  (see `VITE_API_URL` / the fetch calls in `frontend/src`).
- **backend** — Express + TypeScript REST API. Uses [Prisma](https://www.prisma.io/)
  as the ORM against a local SQLite database (`backend/prisma/dev.db`).
  Routes live in `backend/src/routes/` (assembled in `backend/src/app.ts`),
  business logic in `backend/src/services/ledger.ts`, and the Prisma schema is
  in `backend/prisma/schema.prisma`.

The two apps are independent npm packages (npm workspaces) tied together by a
root `package.json` script that runs both dev servers concurrently.

See [`docs/PRD.md`](docs/PRD.md) for what this project is and why, and
[`docs/RUNBOOK.md`](docs/RUNBOOK.md) for how to launch, test, demo, and reset
the database.

## Prerequisites

- Node.js 20+ and npm

## Setup

Install dependencies for both apps from the repo root:

```bash
npm install
```

Set up the backend's SQLite database (creates `backend/prisma/dev.db` and
generates the Prisma client):

```bash
cd backend
npx prisma migrate dev --name init
cd ..
```

## Running locally

From the repo root, start both the frontend and backend together:

```bash
npm run dev
```

- Backend API: http://localhost:4000
- Frontend dev server: http://localhost:5173

Or run them individually:

```bash
npm run dev --workspace=backend    # API only, on :4000
npm run dev --workspace=frontend   # SPA only, on :5173
```

## Useful backend commands

Run these from `backend/`, or via `--workspace=backend` from the root:

- `npm run prisma:generate` — regenerate the Prisma client after schema changes
- `npm run prisma:migrate` — create/apply a new migration
- `npm run prisma:studio` — open Prisma Studio to browse the SQLite database

## Building for production

```bash
npm run build
```

Builds the backend to `backend/dist` and the frontend to `frontend/dist`.
