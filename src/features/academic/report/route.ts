import express from "express";
import { getCenterReport, getGlobalReport } from "./controller";
import authenticator from "../../../middleware/authenticator";
import adminOnly from "../../../middleware/adminOnly";
import validateCoordinator from "../../../middleware/validateCoordinator";

const router = express.Router();

router.get("/center/:centerId", authenticator, validateCoordinator, getCenterReport);
router.get("/global", authenticator, adminOnly, getGlobalReport);

export default router;
