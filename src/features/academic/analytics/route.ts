import express from "express";
import {
  getStudentPerformanceChart,
  getYearPerformanceAnalytics,
  getSystemAnalytics,
} from "./controller";
import authenticator from "../../../middleware/authenticator";
import adminOnly from "../../../middleware/adminOnly";
import validateCoordinator from "../../../middleware/validateCoordinator";

const router = express.Router();

router.get("/student/:studentId", authenticator, getStudentPerformanceChart);
router.get("/years", authenticator, validateCoordinator, getYearPerformanceAnalytics);
router.get("/system", authenticator, adminOnly, getSystemAnalytics);

export default router;