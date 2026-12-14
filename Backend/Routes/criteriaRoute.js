import express from "express";

import authMiddleware from "../Middleware/authMiddleware.js";
import sanitizeInput from "../Middleware/sanitize.js";

import {
  CreateCriterion,
  GetCriteria,
  DeleteCriterion,
} from "../Controller/criteriaController.js";

const router = express.Router();

router.get("/", authMiddleware, GetCriteria);
router.post("/", authMiddleware, sanitizeInput, CreateCriterion);
router.delete("/:id", authMiddleware, DeleteCriterion);

export default router;
