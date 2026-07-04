import { Router } from "express";
import { z } from "zod";
import { getAccountWithHistory } from "../services/ledger";

const router = Router();

const paramsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const querySchema = z.object({
  historyLimit: z.coerce.number().int().positive().max(200).optional(),
});

router.get("/accounts/:id", async (req, res, next) => {
  try {
    const { id } = paramsSchema.parse(req.params);
    const { historyLimit } = querySchema.parse(req.query);
    const result = await getAccountWithHistory(id, historyLimit);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
