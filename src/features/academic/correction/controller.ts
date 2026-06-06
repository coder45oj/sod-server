import { Req } from "../../../types";
import response from "../../../utilities/response";
import StudentResult, { ResultStatus } from "../results/model";
import ResultCorrection, { CorrectionStatus } from "./model";
import { NextFunction, Response } from "express";

export const requestCorrection = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { resultId, yearId, requestedScore, reason } = req.body;

    const result = await StudentResult.findById(resultId);
    if (!result) return response(res, 404, "Result not found");

    if (result.studentId.toString() !== req.user!._id.toString()) {
      return response(res, 403, "You can only request correction on your own results");
    }

    if (result.status === ResultStatus.DRAFT) {
      return response(res, 400, "Cannot request correction on unpublished results");
    }

    const yearEntry = result.yearScores.find(
      (ys) => ys.yearId.toString() === yearId,
    );
    if (!yearEntry) return response(res, 404, "Year score not found in result");

    const existing = await ResultCorrection.findOne({
      resultId,
      studentId: req.user!._id,
      yearId,
      status: CorrectionStatus.PENDING,
    });
    if (existing) {
      return response(res, 400, "A pending correction request already exists for this year");
    }

    const correction = await ResultCorrection.create({
      resultId,
      studentId: req.user!._id,
      yearId,
      requestedScore,
      currentScore: yearEntry.score,
      reason,
      status: CorrectionStatus.PENDING,
    });

    response(res, 201, "Correction request submitted", correction);
  } catch (err) {
    next(err);
  }
};

export const getCorrections = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const filter: any = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.user?.type === "student") {
      filter.studentId = req.user._id;
    }
    if (req.query.resultId) filter.resultId = req.query.resultId;

    const corrections = await ResultCorrection.find(filter)
      .populate("studentId", "firstName lastName matricNumber")
      .populate("yearId", "name number")
      .populate("resultId", "average totalScore")
      .populate("resolvedBy", "firstName lastName")
      .sort({ createdAt: -1 })
      .lean();

    response(res, 200, "Corrections fetched", corrections);
  } catch (err) {
    next(err);
  }
};

export const resolveCorrection = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { status, rejectionReason } = req.body;

    const correction = await ResultCorrection.findById(req.params.id);
    if (!correction) return response(res, 404, "Correction not found");
    if (correction.status !== CorrectionStatus.PENDING) {
      return response(res, 400, "Correction already resolved");
    }

    if (status === "approved") {
      const result = await StudentResult.findById(correction.resultId);
      if (!result) return response(res, 404, "Result not found");

      const yearIdx = result.yearScores.findIndex(
        (ys) => ys.yearId.toString() === correction.yearId.toString(),
      );
      if (yearIdx === -1) return response(res, 404, "Year score not found in result");

      result.yearScores[yearIdx].score = correction.requestedScore;

      const scores = result.yearScores.map((ys) => ys.score);
      result.totalScore = scores.reduce((a, b) => a + b, 0);
      result.average = scores.length
        ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2))
        : 0;

      await result.save();
    }

    correction.status = status as CorrectionStatus;
    correction.resolvedBy = req.user!._id as any;
    correction.resolvedAt = new Date();
    if (rejectionReason) correction.rejectionReason = rejectionReason;
    await correction.save();

    response(res, 200, `Correction ${status}`);
  } catch (err) {
    next(err);
  }
};