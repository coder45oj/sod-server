import { Req } from "../../../types";
import response from "../../../utilities/response";
import { buildCenterReport, buildGlobalReport } from "../services/report.service";
import { NextFunction, Response } from "express";

export const getCenterReport = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { centerId } = req.params;
    const { sessionId } = req.query;

    if (!sessionId) {
      return response(res, 400, "sessionId is required");
    }

    const report = await buildCenterReport(
      centerId,
      sessionId as string,
    );
    response(res, 200, "Center report generated", report);
  } catch (err) {
    next(err);
  }
};

export const getGlobalReport = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { sessionId } = req.query;
    if (!sessionId) return response(res, 400, "sessionId is required");

    const report = await buildGlobalReport(
      sessionId as string,
    );
    response(res, 200, "Global report generated", report);
  } catch (err) {
    next(err);
  }
};