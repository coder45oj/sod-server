import express from "express";
import sessionRouter from "./session/route";
import subjectsRouter from "./subjects/route";
import gradesRouter from "./grade/route";
import resultsRouter from "./results/route";
import correctionRouter from "./correction/route";
import reportRouter from "./report/route";
import analyticsRouter from "./analytics/route";

const router = express.Router();

router.use("/sessions", sessionRouter);
router.use("/subjects", subjectsRouter);
router.use("/grades", gradesRouter);
router.use("/results", resultsRouter);
router.use("/corrections", correctionRouter);
router.use("/reports", reportRouter);
router.use("/analytics", analyticsRouter);

export default router;
