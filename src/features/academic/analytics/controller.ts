import { Req } from "../../../types";
import response from "../../../utilities/response";
import {
  getStudentPerformance,
  getSubjectPerformance,
  getCenterPerformanceAnalytics,
} from "../services/analytics.service";
import { NextFunction, Response } from "express";

export const getStudentPerformanceChart = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const studentId = req.params.studentId || req.user?._id?.toString();
    if (!studentId) return response(res, 400, "Student ID is required");
    const data = await getStudentPerformance(studentId);
    response(res, 200, "Student performance data", data);
  } catch (err) {
    next(err);
  }
};

export const getSubjectPerformanceAnalytics = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { sessionId, termId } = req.query;
    const data = await getSubjectPerformance(
      sessionId as string | undefined,
      termId as string | undefined,
    );
    response(res, 200, "Subject performance analytics", data);
  } catch (err) {
    next(err);
  }
};

export const getSystemAnalytics = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { sessionId, termId } = req.query;
    const centerData = await getCenterPerformanceAnalytics(
      sessionId as string | undefined,
      termId as string | undefined,
    );
    response(res, 200, "System analytics", centerData);
  } catch (err) {
    next(err);
  }
};
