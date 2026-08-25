import { Router } from "express";
import authenticator from "../../middleware/authenticator";
import coordinatorOnly from "../../middleware/coordinatorOnly";
import adminOnly from "../../middleware/adminOnly";
import { parser } from "../../middleware/file-handler";
import {
  confirmManualOrder,
  createStripeManualOrder,
  createZelleManualOrder,
  getManualOrderZelleDetails,
  getManualOrders,
  getManualOrdersSummary,
  uploadManualOrderReceipt,
  adminDeleteManualOrder,
} from "./controller";

const router = Router();

router.get("/zelle-details", authenticator, coordinatorOnly, getManualOrderZelleDetails);
router.post("/stripe", authenticator, coordinatorOnly, createStripeManualOrder);
router.post("/zelle", authenticator, coordinatorOnly, createZelleManualOrder);
router.get("/summary", authenticator, getManualOrdersSummary);
router.get("/", authenticator, getManualOrders);
router.patch("/:id/confirm", authenticator, adminOnly, confirmManualOrder);
router.delete("/:id", authenticator, adminOnly, adminDeleteManualOrder);
router.patch(
  "/:id/receipt",
  authenticator,
  parser.single("receipt"),
  uploadManualOrderReceipt,
);

export default router;
