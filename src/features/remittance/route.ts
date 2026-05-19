import { Router } from "express";
import authenticator from "../../middleware/authenticator";
import adminOnly from "../../middleware/adminOnly";
import coordinatorOnly from "../../middleware/coordinatorOnly";
import {
  createStripeRemittance,
  createZelleRemittance,
  getZelleDetails,
  getRemittances,
  confirmRemittance,
  rejectRemittance,
} from "./controller";

const router = Router();

// Coordinator endpoints
router.post("/stripe", authenticator, coordinatorOnly, createStripeRemittance);
router.post("/zelle", authenticator, coordinatorOnly, createZelleRemittance);
router.get("/zelle-details", authenticator, coordinatorOnly, getZelleDetails);

// Shared listing (coordinators see own, admins see all)
router.get("/", authenticator, getRemittances);

// Admin-only endpoints
router.patch("/:id/confirm", authenticator, adminOnly, confirmRemittance);
router.patch("/:id/reject", authenticator, adminOnly, rejectRemittance);

export default router;
