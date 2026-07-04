import { Router } from "express";
import { z } from "zod";
import { createTransaction, getTransaction, listTransactions } from "../services/ledger";

const router = Router();

const createTransactionSchema = z.object({
  sourceAccountId: z.number().int().positive(),
  destinationAccountId: z.number().int().positive(),
  amount: z.number().int().positive(),
  settlementType: z.enum(["RTGS", "NET_SETTLEMENT"]),
  actor: z.string().min(1).optional(),
});

router.post("/transactions", async (req, res, next) => {
  try {
    const input = createTransactionSchema.parse(req.body);
    const transaction = await createTransaction(input);
    res.status(201).json(transaction);
  } catch (err) {
    next(err);
  }
});

const listTransactionsSchema = z.object({
  status: z.enum(["PENDING", "SETTLED", "FAILED"]).optional(),
  institutionId: z.coerce.number().int().positive().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  limit: z.coerce.number().int().positive().max(500).optional(),
});

router.get("/transactions", async (req, res, next) => {
  try {
    const filters = listTransactionsSchema.parse(req.query);
    const transactions = await listTransactions(filters);
    res.json(transactions);
  } catch (err) {
    next(err);
  }
});

const transactionIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

router.get("/transactions/:id", async (req, res, next) => {
  try {
    const { id } = transactionIdParamsSchema.parse(req.params);
    const transaction = await getTransaction(id);
    res.json(transaction);
  } catch (err) {
    next(err);
  }
});

export default router;
