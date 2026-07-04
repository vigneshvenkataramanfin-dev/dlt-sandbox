import { prisma } from "../src/db";

export async function resetDb() {
  await prisma.auditEvent.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.settlementBatch.deleteMany();
  await prisma.account.deleteMany();
  await prisma.institution.deleteMany();
}

interface AccountFixture {
  balance: number;
  currency?: string;
  status?: string;
}

export async function seedInstitutionWithAccounts(
  name: string,
  routingCode: string,
  accounts: AccountFixture[],
) {
  const institution = await prisma.institution.create({
    data: { name, routingCode, reserveBalance: 0 },
  });

  const created = [];
  for (const a of accounts) {
    created.push(
      await prisma.account.create({
        data: {
          institutionId: institution.id,
          balance: a.balance,
          currency: a.currency ?? "USD",
          status: a.status ?? "ACTIVE",
        },
      }),
    );
  }

  return { institution, accounts: created };
}
