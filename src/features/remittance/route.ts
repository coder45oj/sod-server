import { Router } from "express";
import authenticator from "../../middleware/authenticator";
import adminOnly from "../../middleware/adminOnly";
import coordinatorOnly from "../../middleware/coordinatorOnly";
import { parser } from "../../middleware/file-handler";
import {
  createStripeRemittance,
  createZelleRemittance,
  getZelleDetails,
  getRemittances,
  getRemittanceSummary,
  confirmRemittance,
  rejectRemittance,
  uploadRemittanceReceipt,
  adminDeleteRemittance,
} from "./controller";

const router = Router();

// Coordinator endpoints
router.post("/stripe", authenticator, coordinatorOnly, createStripeRemittance);
router.post("/zelle", authenticator, coordinatorOnly, createZelleRemittance);
router.get("/zelle-details", authenticator, coordinatorOnly, getZelleDetails);

// Shared listing (coordinators see own, admins see all)
router.get("/", authenticator, getRemittances);
router.get("/summary", authenticator, getRemittanceSummary);

// Admin-only endpoints
router.patch("/:id/confirm", authenticator, adminOnly, confirmRemittance);
router.patch("/:id/reject", authenticator, adminOnly, rejectRemittance);
router.delete("/:id", authenticator, adminOnly, adminDeleteRemittance);

// Coordinator or admin can upload a payment receipt
router.patch(
  "/:id/receipt",
  authenticator,
  parser.single("receipt"),
  uploadRemittanceReceipt,
);

export default router;
