import express from "express";

import authMiddleware from "../Middleware/authMiddleware.js";
import sanitizeInput from "../Middleware/sanitize.js";

import {
  GetOutlook,
  CreateOutlookEntry,
  UpdateOutlookEntry,
  DeleteOutlookEntry,
} from "../Controller/outlookController.js";

const router = express.Router();

router.get("/", authMiddleware, GetOutlook);
router.post("/", authMiddleware, sanitizeInput, CreateOutlookEntry);
router.put("/:id", authMiddleware, sanitizeInput, UpdateOutlookEntry);
router.delete("/:id", authMiddleware, DeleteOutlookEntry);

export default router;
