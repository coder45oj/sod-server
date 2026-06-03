import { Req } from "../../../types";
import response from "../../../utilities/response";
import StudentResult, { ResultStatus } from "../results/model";
import ResultCorrection, { CorrectionStatus } from "./model";
import { loadGradeRules, calculateGrade } from "../services/grade.service";
import { NextFunction, Response } from "express";

export const requestCorrection = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { resultId, subjectId, requestedScore, reason } = req.body;

    const result = await StudentResult.findById(resultId);
    if (!result) return response(res, 404, "Result not found");

    if (result.studentId.toString() !== req.user!._id.toString()) {
      return response(res, 403, "You can only request correction on your own results");
    }

    if (result.status === ResultStatus.DRAFT || result.status === ResultStatus.SUBMITTED) {
      return response(res, 400, "Cannot request correction on unpublished results");
    }

    const subjectEntry = result.subjects.find(
      (s) => s.subjectId.toString() === subjectId,
    );
    if (!subjectEntry) return response(res, 404, "Subject not found in result");

    const existing = await ResultCorrection.findOne({
      resultId,
      studentId: req.user!._id,
      subjectId,
      status: CorrectionStatus.PENDING,
    });
    if (existing) {
      return response(res, 400, "A pending correction request already exists for this subject");
    }

    const correction = await ResultCorrection.create({
      resultId,
      studentId: req.user!._id,
      subjectId,
      requestedScore,
      currentScore: subjectEntry.score,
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
      .populate("subjectId", "name code")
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

      const subjectIdx = result.subjects.findIndex(
        (s) => s.subjectId.toString() === correction.subjectId.toString(),
      );
      if (subjectIdx === -1) return response(res, 404, "Subject not found in result");

      const gradeRules = await loadGradeRules();
      const { grade, remark } = calculateGrade(correction.requestedScore, gradeRules);

      result.subjects[subjectIdx].score = correction.requestedScore;
      result.subjects[subjectIdx].grade = grade;
      result.subjects[subjectIdx].remark = remark;

      const scores = result.subjects.map((s) => s.score);
      result.totalScore = scores.reduce((a, b) => a + b, 0);
      result.average = Number(
        (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2),
      );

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
