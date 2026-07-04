import { Router } from "express";
import { listInstitutions } from "../services/ledger";

const router = Router();

router.get("/institutions", async (_req, res, next) => {
  try {
    const institutions = await listInstitutions();
    res.json(institutions);
  } catch (err) {
    next(err);
  }
});

export default router;
