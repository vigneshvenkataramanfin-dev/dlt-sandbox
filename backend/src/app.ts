import cors from "cors";
import express from "express";
import accountsRouter from "./routes/accounts";
import auditRouter from "./routes/audit";
import institutionsRouter from "./routes/institutions";
import settlementBatchesRouter from "./routes/settlementBatches";
import transactionsRouter from "./routes/transactions";
import { errorHandler } from "./middleware/errorHandler";

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api", transactionsRouter);
  app.use("/api", settlementBatchesRouter);
  app.use("/api", accountsRouter);
  app.use("/api", auditRouter);
  app.use("/api", institutionsRouter);

  app.use(errorHandler);

  return app;
}
