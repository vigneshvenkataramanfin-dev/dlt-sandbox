import { Router } from "express";
import { z } from "zod";
import { listAuditEvents } from "../services/ledger";

const router = Router();

const querySchema = z.object({
  entityType: z.enum(["INSTITUTION", "ACCOUNT", "TRANSACTION", "SETTLEMENT_BATCH"]).optional(),
  accountId: z.coerce.number().int().positive().optional(),
  transactionId: z.coerce.number().int().positive().optional(),
  institutionId: z.coerce.number().int().positive().optional(),
  settlementBatchId: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(1000).optional(),
});

router.get("/audit", async (req, res, next) => {
  try {
    const filters = querySchema.parse(req.query);
    const events = await listAuditEvents(filters);
    res.json(events);
  } catch (err) {
    next(err);
  }
});

export default router;
