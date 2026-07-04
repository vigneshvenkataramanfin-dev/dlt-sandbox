import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { resetDb, seedInstitutionWithAccounts } from "./helpers";

const app = createApp();

beforeEach(async () => {
  await resetDb();
});

describe("POST /api/transactions", () => {
  it("creates and instantly settles an RTGS transfer", async () => {
    const { accounts } = await seedInstitutionWithAccounts("Bank X", "BANKX01", [
      { balance: 5_000 },
      { balance: 0 },
    ]);

    const res = await request(app).post("/api/transactions").send({
      sourceAccountId: accounts[0].id,
      destinationAccountId: accounts[1].id,
      amount: 1_000,
      settlementType: "RTGS",
    });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe("SETTLED");
  });

  it("returns 422 for insufficient balance", async () => {
    const { accounts } = await seedInstitutionWithAccounts("Bank Y", "BANKY01", [
      { balance: 100 },
      { balance: 0 },
    ]);

    const res = await request(app).post("/api/transactions").send({
      sourceAccountId: accounts[0].id,
      destinationAccountId: accounts[1].id,
      amount: 1_000,
      settlementType: "RTGS",
    });

    expect(res.status).toBe(422);
  });

  it("returns 400 for an invalid body", async () => {
    const res = await request(app).post("/api/transactions").send({});
    expect(res.status).toBe(400);
  });
});

describe("GET /api/accounts/:id", () => {
  it("returns account details with recent transaction history", async () => {
    const { accounts } = await seedInstitutionWithAccounts("Bank Z", "BANKZ01", [
      { balance: 5_000 },
      { balance: 0 },
    ]);
    await request(app).post("/api/transactions").send({
      sourceAccountId: accounts[0].id,
      destinationAccountId: accounts[1].id,
      amount: 500,
      settlementType: "RTGS",
    });

    const res = await request(app).get(`/api/accounts/${accounts[0].id}`);

    expect(res.status).toBe(200);
    expect(res.body.account.balance).toBe(4_500);
    expect(res.body.transactions).toHaveLength(1);
  });

  it("returns 404 for a missing account", async () => {
    const res = await request(app).get("/api/accounts/999999");
    expect(res.status).toBe(404);
  });
});

describe("POST /api/settlement-batches/run", () => {
  it("processes queued net-settlement transactions", async () => {
    const { accounts } = await seedInstitutionWithAccounts("Bank Q", "BANKQ01", [
      { balance: 2_000 },
      { balance: 0 },
    ]);
    await request(app).post("/api/transactions").send({
      sourceAccountId: accounts[0].id,
      destinationAccountId: accounts[1].id,
      amount: 500,
      settlementType: "NET_SETTLEMENT",
    });

    const res = await request(app).post("/api/settlement-batches/run").send({});

    expect(res.status).toBe(200);
    expect(res.body.processed).toBe(1);
    expect(res.body.settled).toBe(1);
  });
});

describe("GET /api/transactions", () => {
  it("filters by status", async () => {
    const { accounts } = await seedInstitutionWithAccounts("Bank S", "BANKS01", [
      { balance: 2_000 },
      { balance: 0 },
    ]);
    await request(app).post("/api/transactions").send({
      sourceAccountId: accounts[0].id,
      destinationAccountId: accounts[1].id,
      amount: 500,
      settlementType: "NET_SETTLEMENT",
    });

    const res = await request(app).get("/api/transactions").query({ status: "PENDING" });

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].status).toBe("PENDING");
  });
});

describe("GET /api/transactions/:id", () => {
  it("returns a single transaction", async () => {
    const { accounts } = await seedInstitutionWithAccounts("Bank T", "BANKT01", [
      { balance: 1_000 },
      { balance: 0 },
    ]);
    const created = await request(app).post("/api/transactions").send({
      sourceAccountId: accounts[0].id,
      destinationAccountId: accounts[1].id,
      amount: 100,
      settlementType: "RTGS",
    });

    const res = await request(app).get(`/api/transactions/${created.body.id}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(created.body.id);
    expect(res.body.status).toBe("SETTLED");
  });

  it("returns 404 for a missing transaction", async () => {
    const res = await request(app).get("/api/transactions/999999");
    expect(res.status).toBe(404);
  });
});

describe("GET /api/institutions", () => {
  it("returns institutions with their accounts", async () => {
    await seedInstitutionWithAccounts("Bank U", "BANKU01", [{ balance: 1_000 }, { balance: 0 }]);

    const res = await request(app).get("/api/institutions");

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].name).toBe("Bank U");
    expect(res.body[0].accounts).toHaveLength(2);
  });
});

describe("GET /api/audit", () => {
  it("returns the append-only audit trail", async () => {
    const { accounts } = await seedInstitutionWithAccounts("Bank R", "BANKR01", [
      { balance: 1_000 },
      { balance: 0 },
    ]);
    await request(app).post("/api/transactions").send({
      sourceAccountId: accounts[0].id,
      destinationAccountId: accounts[1].id,
      amount: 100,
      settlementType: "RTGS",
    });

    const res = await request(app).get("/api/audit");

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });
});
