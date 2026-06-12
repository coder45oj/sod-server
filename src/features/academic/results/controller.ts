import mongoose from "mongoose";
import { Req } from "../../../types";
import response from "../../../utilities/response";
import StudentResult, { ResultStatus } from "./model";
import { User } from "../../user/model";
import { AcademicYear, AcademicSession } from "../session/model";
import { NextFunction, Response } from "express";
import * as XLSX from "xlsx";
import { createNotification } from "../../notification/service";
import { NotificationType } from "../../notification/model";

export const getResults = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const filter: any = {};
    if (req.query.studentId) filter.studentId = req.query.studentId;
    if (req.query.sessionId) filter.sessionId = req.query.sessionId;
    if (req.query.yearId) filter["yearScores.yearId"] = req.query.yearId;
    if (req.query.centerId) filter.centerId = req.query.centerId;
    if (req.query.status) filter.status = req.query.status;

    if (req.user?.type === "coordinator") {
      filter.centerId = req.user.center;
    }
    if (req.user?.type === "student") {
      filter.studentId = req.user._id;
      filter.status = ResultStatus.PUBLISHED;
    }

    const results = await StudentResult.find(filter)
      .populate("studentId", "firstName lastName matricNumber")
      .populate("centerId", "name")
      .populate("sessionId", "name")
      .populate("yearScores.yearId", "name number")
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
      status: ResultStatus.PUBLISHED,
    })
      .populate("centerId", "name")
      .populate("sessionId", "name")
      .populate("yearScores.yearId", "name number")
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
    const { studentId, sessionId, yearScores } = req.body;
    const centerId = req.body.centerId || req.user?.center;

    const scores = yearScores.map((s: any) => s.score);
    const totalScore = scores.reduce((a: number, b: number) => a + b, 0);
    const average = scores.length
      ? Number((totalScore / scores.length).toFixed(2))
      : 0;

    const result = await StudentResult.create({
      studentId,
      centerId,
      sessionId,
      yearScores,
      totalScore,
      average,
      status: ResultStatus.DRAFT,
    });

    const populated = await StudentResult.findById(result._id)
      .populate("studentId", "firstName lastName matricNumber")
      .populate("centerId", "name")
      .populate("sessionId", "name")
      .populate("yearScores.yearId", "name number");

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

    if (req.body.yearScores) {
      const scores = req.body.yearScores.map((s: any) => s.score);
      const totalScore = scores.reduce((a: number, b: number) => a + b, 0);
      const average = scores.length
        ? Number((totalScore / scores.length).toFixed(2))
        : 0;

      result.yearScores = req.body.yearScores as any;
      result.totalScore = totalScore;
      result.average = average;
    }

    if (req.body.sessionId) result.sessionId = req.body.sessionId;

    await result.save();

    const populated = await StudentResult.findById(result._id)
      .populate("studentId", "firstName lastName matricNumber")
      .populate("centerId", "name")
      .populate("sessionId", "name")
      .populate("yearScores.yearId", "name number");

    response(res, 200, "Result updated", populated);
  } catch (err) {
    next(err);
  }
};

export const publishResults = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { sessionId } = req.body;
    const centerId = req.body.centerId || req.user?.center;

    const result = await StudentResult.updateMany(
      { centerId, sessionId, status: ResultStatus.DRAFT },
      { $set: { status: ResultStatus.PUBLISHED, publishedAt: new Date() } },
    );

    // Notify students that their results have been published
    if (result.modifiedCount > 0) {
      const session = await AcademicSession.findById(sessionId).select("name").lean();
      const sessionName = session?.name || "this session";

      const publishedResults = await StudentResult.find(
        { centerId, sessionId, status: ResultStatus.PUBLISHED },
        { studentId: 1 },
      ).lean();

      const notifiedStudents = new Set<string>();
      for (const r of publishedResults) {
        const studentId = r.studentId?.toString();
        if (!studentId || notifiedStudents.has(studentId)) continue;
        notifiedStudents.add(studentId);

        await createNotification({
          recipient: studentId,
          type: NotificationType.RESULTS_PUBLISHED,
          message: `Your results for ${sessionName} have been published. Check them now!`,
        });
      }
    }

    response(res, 200, `Published ${result.modifiedCount} results`);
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
      .populate("yearScores.yearId", "name number")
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
      .populate("yearScores.yearId", "name number")
      .lean();

    if (!result) return response(res, 404, "Result not found");

    if (req.user?.type === "student" && result.status === ResultStatus.DRAFT) {
      return response(res, 403, "Result not yet published");
    }

    const student = result.studentId as any;
    const center = result.centerId as any;
    const session = result.sessionId as any;

    const payload = {
      schoolName: "School of Disciples",
      centerName: center?.name || "Unknown",
      studentName:
        `${student?.firstName || ""} ${student?.lastName || ""}`.trim() ||
        "Student",
      studentId: student?._id?.toString() || "Unknown",
      matricNumber: student?.matricNumber,
      academicSession: session?.name || "Unknown",
      years: result.yearScores.map((ys: any) => ({
        name: ys.yearId?.name || "Unknown",
        score: ys.score,
        grade: ys.grade,
        remark: ys.remark,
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

    const centerId = req.body.centerId || req.user?.center;
    const sessionId = req.body.sessionId;

    if (!sessionId) {
      return response(res, 400, "sessionId is required");
    }

    const years = await AcademicYear.find({ sessionId })
      .select("name number")
      .sort({ number: 1 })
      .lean();

    if (years.length === 0) {
      return response(res, 400, "No years found for this session");
    }

    const yearColumnMap = new Map<string, string>();
    const headers = Object.keys(data[0]);

    for (const header of headers) {
      if (
        header !== "studentId" &&
        header !== "matricNumber" &&
        header !== "email"
      ) {
        const yearKey = header.toLowerCase().replace(/\s+/g, "");
        const year = years.find(
          (y) => y.name.toLowerCase().replace(/\s+/g, "") === yearKey,
        );
        if (year) {
          yearColumnMap.set(header, year._id.toString());
        }
      }
    }

    if (yearColumnMap.size === 0) {
      return response(
        res,
        400,
        "No matching year columns found. Ensure headers match year names (e.g., year1, Year 1).",
      );
    }

    const session = await AcademicSession.findById(sessionId).select("endYear").lean();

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

        if (session && student.admissionYear && session.startYear &&
            student.admissionYear !== session.startYear) {
          errors.push({
            row: i + 1,
            studentId,
            error: `Student admitted in ${student.admissionYear}, not in this session (${session.startYear})`,
          });
          continue;
        }

        if (centerId && student.center?.toString() !== centerId) {
          errors.push({
            row: i + 1,
            studentId,
            error: "Student does not belong to your center",
          });
          continue;
        }

        const yearScores: any[] = [];
        for (const [header, yearId] of yearColumnMap) {
          const score = Number(row[header]);
          if (isNaN(score)) continue;
          yearScores.push({ yearId, score });
        }

        if (yearScores.length === 0) {
          errors.push({
            row: i + 1,
            studentId,
            error: "No valid scores found",
          });
          continue;
        }

        const existing = await StudentResult.findOne({
          studentId: student._id,
          sessionId,
        });

        if (existing) {
          for (const ys of yearScores) {
            const idx = existing.yearScores.findIndex(
              (e) => e.yearId.toString() === ys.yearId,
            );
            if (idx >= 0) {
              existing.yearScores[idx].score = ys.score;
            } else {
              existing.yearScores.push(ys);
            }
          }
          const allScores = existing.yearScores.map((ys) => ys.score);
          existing.totalScore = allScores.reduce((a: number, b: number) => a + b, 0);
          existing.average = allScores.length
            ? Number((existing.totalScore / allScores.length).toFixed(2))
            : 0;
          existing.status = ResultStatus.DRAFT;
          await existing.save();
          results.push({ row: i + 1, studentId, action: "updated" });
        } else {
          const createScores = yearScores.map((ys) => ys.score);
          const createTotal = createScores.reduce((a: number, b: number) => a + b, 0);
          const createAvg = createScores.length
            ? Number((createTotal / createScores.length).toFixed(2))
            : 0;
          await StudentResult.create({
            studentId: student._id,
            centerId,
            sessionId,
            yearScores,
            totalScore: createTotal,
            average: createAvg,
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
    const { studentId, sessionId } = req.query as Record<string, string>;

    const yearHeaders = Array.from({ length: 10 }, (_, i) => `year${i + 1}`);

    const headerRow: Record<string, string | number> = {
      matricNumber: "2026SOD0001",
      ...Object.fromEntries(yearHeaders.map((h) => [h, 0])),
    };

    const exampleRow: Record<string, string | number> = {
      matricNumber: "2026SOD0002",
      ...Object.fromEntries(yearHeaders.map((h) => [h, 0])),
    };

    let rows = [headerRow, exampleRow];

    // If studentId and sessionId are provided, prefill existing scores
    if (studentId && sessionId) {
      const existing = await StudentResult.findOne({
        studentId,
        sessionId,
      })
        .populate("yearScores.yearId", "name")
        .lean();

      if (existing) {
        const student = await User.findById(studentId)
          .select("matricNumber firstName lastName")
          .lean();

        const prefillRow: Record<string, any> = {
          matricNumber: student?.matricNumber || studentId,
        };

        const years = await AcademicYear.find({ sessionId })
          .select("name number")
          .lean();

        for (const year of years) {
          const colKey = year.name.toLowerCase().replace(/\s+/g, "");
          const ys = existing.yearScores.find(
            (s) => s.yearId.toString() === year._id.toString(),
          );
          prefillRow[colKey] = ys ? ys.score : "";
        }

        rows = [headerRow, prefillRow];
      }
    }

    const worksheet = XLSX.utils.json_to_sheet(rows);

    const colWidths = [{ wch: 20 }, ...yearHeaders.map(() => ({ wch: 12 }))];
    worksheet["!cols"] = colWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Results");

    const guideData = [
      {
        Column: "matricNumber",
        Description: "Student matric number (required)",
      },
      {
        Column: "email",
        Description: "Alternative: use student email instead",
      },
      ...yearHeaders.map((h, i) => ({
        Column: h,
        Description: `Score for Year ${i + 1} (0–100)`,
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

