import { Router } from "express";
import { z } from "zod";
import { runSettlementBatch } from "../services/ledger";

const router = Router();

const runSchema = z.object({
  actor: z.string().min(1).optional(),
});

router.post("/settlement-batches/run", async (req, res, next) => {
  try {
    const body = runSchema.parse(req.body ?? {});
    const result = await runSettlementBatch(body.actor);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
