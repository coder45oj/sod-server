import { Router } from "express";
import authenticator from "../../middleware/authenticator";
import adminOnly from "../../middleware/adminOnly";
import { parser } from "../../middleware/file-handler";
import {
  getTransactions,
  confirmTransactionHandler,
  rejectTransactionHandler,
  uploadTransactionReceipt,
} from "./controller";

const router = Router();

router.get("/", authenticator, getTransactions);
router.patch("/:id/confirm", authenticator, adminOnly, confirmTransactionHandler);
router.patch("/:id/reject", authenticator, adminOnly, rejectTransactionHandler);
router.patch("/:id/receipt", authenticator, parser.single("receipt"), uploadTransactionReceipt);

export default router;
