import express from "express";
import {
  getStudentPerformanceChart,
  getSubjectPerformanceAnalytics,
  getSystemAnalytics,
} from "./controller";
import authenticator from "../../../middleware/authenticator";
import adminOnly from "../../../middleware/adminOnly";
import validateCoordinator from "../../../middleware/validateCoordinator";

const router = express.Router();

router.get("/student/:studentId", authenticator, getStudentPerformanceChart);
router.get("/subjects", authenticator, validateCoordinator, getSubjectPerformanceAnalytics);
router.get("/system", authenticator, adminOnly, getSystemAnalytics);

export default router;
