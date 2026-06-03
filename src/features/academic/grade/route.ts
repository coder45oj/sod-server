import express from "express";
import { getGradeRules, updateGradeRules } from "./controller";
import authenticator from "../../../middleware/authenticator";
import adminOnly from "../../../middleware/adminOnly";

const router = express.Router();

router
  .route("/")
  .get(authenticator, getGradeRules)
  .patch(authenticator, adminOnly, updateGradeRules);

export default router;
