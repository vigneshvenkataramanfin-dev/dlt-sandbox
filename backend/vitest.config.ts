import path from "node:path";
import { defineConfig } from "vitest/config";

const testDbPath = path.join(__dirname, "prisma", "test.db");

export default defineConfig({
  test: {
    globalSetup: ["./tests/globalSetup.ts"],
    env: {
      DATABASE_URL: `file:${testDbPath}`,
    },
    testTimeout: 15000,
    hookTimeout: 15000,
    fileParallelism: false,
  },
});
