import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

interface AccountSeed {
  currency: string;
  balance: number; // minor units
  status?: string;
}

interface InstitutionSeed {
  name: string;
  routingCode: string;
  reserveBalance: number; // minor units
  accounts: AccountSeed[];
}

const institutions: InstitutionSeed[] = [
  {
    name: "Northwind Trust Bank",
    routingCode: "NWTBUS33",
    reserveBalance: 500_000_00,
    accounts: [
      { currency: "USD", balance: 125_000_00 },
      { currency: "USD", balance: 42_500_00 },
      { currency: "EUR", balance: 18_000_00, status: "FROZEN" },
    ],
  },
  {
    name: "Meridian Clearing Bank",
    routingCode: "MRDNGB2L",
    reserveBalance: 750_000_00,
    accounts: [
      { currency: "GBP", balance: 96_300_00 },
      { currency: "USD", balance: 210_000_00 },
    ],
  },
  {
    name: "Atlas Reserve Bank",
    routingCode: "ATLSUS44",
    reserveBalance: 1_200_000_00,
    accounts: [
      { currency: "USD", balance: 340_000_00 },
      { currency: "USD", balance: 15_750_00 },
      { currency: "EUR", balance: 62_000_00 },
    ],
  },
];

async function main() {
  for (const inst of institutions) {
    const institution = await prisma.institution.upsert({
      where: { routingCode: inst.routingCode },
      update: {
        name: inst.name,
        reserveBalance: inst.reserveBalance,
      },
      create: {
        name: inst.name,
        routingCode: inst.routingCode,
        reserveBalance: inst.reserveBalance,
      },
    });

    await prisma.auditEvent.create({
      data: {
        entityType: "INSTITUTION",
        action: "CREATED",
        actor: "system:seed",
        institutionId: institution.id,
        balanceAfter: institution.reserveBalance,
      },
    });

    for (const acct of inst.accounts) {
      const account = await prisma.account.create({
        data: {
          institutionId: institution.id,
          currency: acct.currency,
          balance: acct.balance,
          status: acct.status ?? "ACTIVE",
        },
      });

      await prisma.auditEvent.create({
        data: {
          entityType: "ACCOUNT",
          action: "CREATED",
          actor: "system:seed",
          institutionId: institution.id,
          accountId: account.id,
          balanceAfter: account.balance,
        },
      });
    }

    console.log(
      `Seeded ${institution.name} (${institution.routingCode}) with ${inst.accounts.length} account(s)`,
    );
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
