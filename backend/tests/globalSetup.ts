import { execSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";

const backendRoot = path.join(__dirname, "..");
const testDbPath = path.join(backendRoot, "prisma", "test.db");

function cleanupDbFiles() {
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    const file = `${testDbPath}${suffix}`;
    if (existsSync(file)) rmSync(file);
  }
}

export async function setup() {
  cleanupDbFiles();
  execSync("npx prisma db push --skip-generate --accept-data-loss", {
    cwd: backendRoot,
    env: { ...process.env, DATABASE_URL: `file:${testDbPath}` },
    stdio: "inherit",
  });
}

export async function teardown() {
  cleanupDbFiles();
}
