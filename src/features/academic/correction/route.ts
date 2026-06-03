import express from "express";
import { requestCorrection, getCorrections, resolveCorrection } from "./controller";
import authenticator from "../../../middleware/authenticator";
import adminOnly from "../../../middleware/adminOnly";
import { createCorrectionValidator, resolveCorrectionValidator } from "./validator";
import validator from "../../../middleware/validator";

const router = express.Router();

router
  .route("/")
  .get(authenticator, getCorrections)
  .post(authenticator, createCorrectionValidator, validator, requestCorrection);

router.patch(
  "/:id/resolve",
  authenticator,
  adminOnly,
  resolveCorrectionValidator,
  validator,
  resolveCorrection,
);

export default router;
