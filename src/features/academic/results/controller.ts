import mongoose from "mongoose";
import { Req } from "../../../types";
import response from "../../../utilities/response";
import StudentResult, { ResultStatus } from "./model";
import Subject from "../subjects/model";
import { User } from "../../user/model";
import {
  loadGradeRules,
  calculateGrade,
  calculateTotal,
  calculateAverage,
} from "../services/grade.service";
import { NextFunction, Response } from "express";
import * as XLSX from "xlsx";

export const getResults = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const filter: any = {};
    if (req.query.studentId) filter.studentId = req.query.studentId;
    if (req.query.sessionId) filter.sessionId = req.query.sessionId;
    if (req.query.termId) filter.termId = req.query.termId;
    if (req.query.centerId) filter.centerId = req.query.centerId;
    if (req.query.status) filter.status = req.query.status;

    if (req.user?.type === "coordinator") {
      filter.centerId = req.user.center;
    }
    if (req.user?.type === "student") {
      filter.studentId = req.user._id;
      filter.status = { $in: [ResultStatus.PUBLISHED, ResultStatus.LOCKED] };
    }

    const results = await StudentResult.find(filter)
      .populate("studentId", "firstName lastName matricNumber")
      .populate("centerId", "name")
      .populate("sessionId", "name")
      .populate("termId", "name")
      .populate("subjects.subjectId", "name code creditUnit")
      .sort({ createdAt: -1 })
      .lean();

    response(res, 200, "Results fetched", results);
  } catch (err) {
    next(err);
  }
};

export const getMyResults = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const results = await StudentResult.find({
      studentId: req.user?._id,
      status: { $in: [ResultStatus.PUBLISHED, ResultStatus.LOCKED] },
    })
      .populate("centerId", "name")
      .populate("sessionId", "name")
      .populate("termId", "name")
      .populate("subjects.subjectId", "name code creditUnit")
      .sort({ createdAt: -1 })
      .lean();

    response(res, 200, "Results fetched", results);
  } catch (err) {
    next(err);
  }
};

export const createResult = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { studentId, sessionId, termId, subjects } = req.body;
    const centerId = req.body.centerId || req.user?.center;
    const gradeRules = await loadGradeRules();

    const processedSubjects = subjects.map((s: any) => {
      const { grade, remark } = calculateGrade(s.score, gradeRules);
      return { subjectId: s.subjectId, score: s.score, grade, remark };
    });

    const scores = processedSubjects.map((s: any) => s.score);
    const totalScore = calculateTotal(scores);
    const average = calculateAverage(scores);

    const result = await StudentResult.create({
      studentId,
      centerId,
      sessionId,
      termId,
      subjects: processedSubjects,
      totalScore,
      average,
      status: ResultStatus.DRAFT,
    });

    const populated = await StudentResult.findById(result._id)
      .populate("studentId", "firstName lastName matricNumber")
      .populate("centerId", "name")
      .populate("sessionId", "name")
      .populate("termId", "name")
      .populate("subjects.subjectId", "name code creditUnit");

    response(res, 201, "Result created", populated);
  } catch (err) {
    next(err);
  }
};

export const updateResult = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await StudentResult.findById(req.params.id);
    if (!result) return response(res, 404, "Result not found");

    if (result.status !== ResultStatus.DRAFT) {
      return response(res, 400, "Only draft results can be edited");
    }

    if (req.body.subjects) {
      const gradeRules = await loadGradeRules();
      const processedSubjects = req.body.subjects.map((s: any) => {
        const { grade, remark } = calculateGrade(s.score, gradeRules);
        return { subjectId: s.subjectId, score: s.score, grade, remark };
      });

      const scores = processedSubjects.map((s: any) => s.score);
      const totalScore = calculateTotal(scores);
      const average = calculateAverage(scores);

      result.subjects = processedSubjects as any;
      result.totalScore = totalScore;
      result.average = average;
    }

    if (req.body.sessionId) result.sessionId = req.body.sessionId;
    if (req.body.termId) result.termId = req.body.termId;

    await result.save();

    const populated = await StudentResult.findById(result._id)
      .populate("studentId", "firstName lastName matricNumber")
      .populate("centerId", "name")
      .populate("sessionId", "name")
      .populate("termId", "name")
      .populate("subjects.subjectId", "name code creditUnit");

    response(res, 200, "Result updated", populated);
  } catch (err) {
    next(err);
  }
};

export const getResultById = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await StudentResult.findById(req.params.id)
      .populate("studentId", "firstName lastName matricNumber")
      .populate("centerId", "name")
      .populate("sessionId", "name")
      .populate("termId", "name")
      .populate("subjects.subjectId", "name code creditUnit")
      .lean();

    if (!result) return response(res, 404, "Result not found");

    if (req.user?.type === "student" && result.status === ResultStatus.DRAFT) {
      return response(res, 403, "Result not yet published");
    }

    response(res, 200, "Result fetched", result);
  } catch (err) {
    next(err);
  }
};

import { generateReportCardPdf } from "../services/pdf.service";

export const getResultPdf = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await StudentResult.findById(req.params.id)
      .populate("studentId", "firstName lastName matricNumber")
      .populate("centerId", "name")
      .populate("sessionId", "name")
      .populate("termId", "name")
      .populate("subjects.subjectId", "name code creditUnit")
      .lean();

    if (!result) return response(res, 404, "Result not found");

    if (req.user?.type === "student" && result.status === ResultStatus.DRAFT) {
      return response(res, 403, "Result not yet published");
    }

    const student = result.studentId as any;
    const center = result.centerId as any;
    const session = result.sessionId as any;
    const term = result.termId as any;

    const payload = {
      schoolName: "School of Disciples",
      centerName: center?.name || "Unknown",
      studentName:
        `${student?.firstName || ""} ${student?.lastName || ""}`.trim() ||
        "Student",
      studentId: student?._id?.toString() || "Unknown",
      matricNumber: student?.matricNumber,
      academicSession: session?.name || "Unknown",
      term: term?.name || "Unknown",
      subjects: result.subjects.map((sub: any) => ({
        name: sub.subjectId?.name || "Unknown",
        score: sub.score,
        grade: sub.grade,
        remark: sub.remark,
      })),
      totalScore: result.totalScore,
      average: result.average,
      remark: result.average >= 50 ? "Passed" : "Failed",
    };

    const pdfBuffer = await generateReportCardPdf(payload);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=ReportCard-${student?.matricNumber || student?._id?.toString() || "Result"}.pdf`,
    );
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};

export const bulkUploadResults = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    if (!req.file) return response(res, 400, "File is required");

    const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    const data: any[] = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

    if (data.length === 0) {
      return response(res, 400, "File is empty");
    }

    const gradeRules = await loadGradeRules();
    const centerId = req.body.centerId || req.user?.center;
    const sessionId = req.body.sessionId;
    const termId = req.body.termId;

    if (!sessionId || !termId) {
      return response(res, 400, "sessionId and termId are required");
    }

    const subjectCodeMap = new Map<string, string>();
    const subjectNameMap = new Map<string, string>();
    const headers = Object.keys(data[0]);

    for (const header of headers) {
      if (
        header !== "studentId" &&
        header !== "matricNumber" &&
        header !== "email"
      ) {
        const subject = await Subject.findOne({
          $or: [
            { code: header.toUpperCase() },
            { name: { $regex: new RegExp(`^${header}$`, "i") } },
          ],
        }).lean();
        if (subject) {
          subjectCodeMap.set(header, subject._id.toString());
          subjectNameMap.set(header, subject.name);
        }
      }
    }

    if (subjectCodeMap.size === 0) {
      return response(
        res,
        400,
        "No matching subjects found. Ensure subject headers match subject codes/names.",
      );
    }

    const results: any[] = [];
    const errors: any[] = [];

    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      try {
        const studentId = row.studentId || row.matricNumber || row.email;
        if (!studentId) {
          errors.push({
            row: i + 1,
            error: "studentId/matricNumber/email is required",
          });
          continue;
        }

        const isObjectId = mongoose.isValidObjectId(studentId);
        const queryConditions: any[] = [
          { matricNumber: studentId },
          { email: studentId },
        ];
        if (isObjectId) {
          queryConditions.push({ _id: studentId });
        }

        const student = await User.findOne({
          $or: queryConditions,
          type: "user",
        }).lean();

        if (!student) {
          errors.push({ row: i + 1, studentId, error: "Student not found" });
          continue;
        }

        const subjects: any[] = [];
        for (const [header, subId] of subjectCodeMap) {
          const score = Number(row[header]);
          if (isNaN(score)) continue;
          const { grade, remark } = calculateGrade(score, gradeRules);
          subjects.push({ subjectId: subId, score, grade, remark });
        }

        if (subjects.length === 0) {
          errors.push({
            row: i + 1,
            studentId,
            error: "No valid scores found",
          });
          continue;
        }

        const scores = subjects.map((s) => s.score);
        const totalScore = calculateTotal(scores);
        const average = calculateAverage(scores);

        const existing = await StudentResult.findOne({
          studentId: student._id,
          sessionId,
          termId,
        });

        if (existing) {
          existing.subjects = subjects as any;
          existing.totalScore = totalScore;
          existing.average = average;
          existing.status = ResultStatus.DRAFT;
          await existing.save();
          results.push({ row: i + 1, studentId, action: "updated" });
        } else {
          await StudentResult.create({
            studentId: student._id,
            centerId,
            sessionId,
            termId,
            subjects,
            totalScore,
            average,
            status: ResultStatus.DRAFT,
          });
          results.push({ row: i + 1, studentId, action: "created" });
        }
      } catch (err: any) {
        errors.push({ row: i + 1, error: err.message });
      }
    }

    response(res, 200, "Bulk upload processed", {
      total: data.length,
      processed: results.length,
      errors: errors.length,
      details: { results, errors },
    });
  } catch (err) {
    next(err);
  }
};

export const getResultTemplate = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const subjects = await Subject.find().select("code name").lean();

    // Build header row: identity columns + one column per subject code
    const subjectHeaders = subjects.map((s) => s.code);
    const headerRow: Record<string, string | number> = {
      matricNumber: "2025SOD0001",
      ...Object.fromEntries(subjectHeaders.map((code) => [code, 0])),
    };

    // Create a second example row
    const exampleRow: Record<string, string | number> = {
      matricNumber: "2026SOD0002",
      ...Object.fromEntries(subjectHeaders.map((code) => [code, 0])),
    };

    const worksheet = XLSX.utils.json_to_sheet([headerRow, exampleRow]);

    // Style the first row as a guide row (set column widths)
    const colWidths = [{ wch: 20 }, ...subjectHeaders.map(() => ({ wch: 12 }))];
    worksheet["!cols"] = colWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Results");

    // Add a guide sheet
    const guideData = [
      {
        Column: "matricNumber",
        Description: "Student matric number (required)",
      },
      {
        Column: "email",
        Description: "Alternative: use student email instead",
      },
      ...subjectHeaders.map((code) => ({
        Column: code,
        Description: `Score for ${subjects.find((s) => s.code === code)?.name ?? code} (0–100)`,
      })),
    ];
    const guideSheet = XLSX.utils.json_to_sheet(guideData);
    guideSheet["!cols"] = [{ wch: 20 }, { wch: 50 }];
    XLSX.utils.book_append_sheet(workbook, guideSheet, "Guide");

    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      "attachment; filename=results-template.xlsx",
    );
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};
