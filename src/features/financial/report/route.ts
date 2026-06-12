import express from "express";
import { getPaymentReportPdf, getRemittanceReportPdf } from "./controller";
import authenticator from "../../../middleware/authenticator";
import validateCoordinator from "../../../middleware/validateCoordinator";

const router = express.Router();

router.get("/payments/pdf", authenticator, validateCoordinator, getPaymentReportPdf);
router.get("/remittances/pdf", authenticator, validateCoordinator, getRemittanceReportPdf);

export default router;
