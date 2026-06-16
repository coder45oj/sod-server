import { Req } from "../../../types";
import response from "../../../utilities/response";
import { titleCaseName } from "../../../utilities/helpers";
import { buildCenterReport, buildGlobalReport } from "../services/report.service";
import { generateReportPdf } from "../services/pdf.service";
import { NextFunction, Response } from "express";

export const getCenterReport = async (req: Req, res: Response, next: NextFunction) => {
  try {
    let { centerId } = req.params;
    const { sessionId } = req.query;

    if (!sessionId) {
      return response(res, 400, "sessionId is required");
    }

    if (req.user?.type === "coordinator") {
      centerId = req.user.center?.toString() || centerId;
    }

    const data = await buildCenterReport(centerId, sessionId as string);

    const pdfBuffer = await generateReportPdf({
      type: "center",
      schoolName: "School of Disciples",
      centerName: data.centerName,
      sessionName: data.sessionName,
      generatedAt: new Date().toISOString().split("T")[0],
      totalStudents: data.totalStudents,
      passedStudents: data.passedStudents,
      failedStudents: data.failedStudents,
      passRate: data.passRate,
      averageScore: data.averageScore,
      bestStudent: {
        name: titleCaseName(`${(data.bestStudent?.studentId as any)?.firstName || ""} ${(data.bestStudent?.studentId as any)?.lastName || ""}`.trim()) || "Unknown",
        matricNumber: (data.bestStudent?.studentId as any)?.matricNumber,
        average: data.bestStudent?.average || 0,
      },
      lowestStudent: {
        name: titleCaseName(`${(data.lowestStudent?.studentId as any)?.firstName || ""} ${(data.lowestStudent?.studentId as any)?.lastName || ""}`.trim()) || "Unknown",
        matricNumber: (data.lowestStudent?.studentId as any)?.matricNumber,
        average: data.lowestStudent?.average || 0,
      },
      yearAnalyses: data.yearAnalyses.map((ya) => ({
        yearName: ya.yearName,
        averageScore: ya.averageScore,
        highestScore: ya.highestScore,
        lowestScore: ya.lowestScore,
        totalStudents: ya.totalStudents,
      })),
      students: data.students.map((s) => ({
        rank: s.rank,
        name: titleCaseName(`${s.firstName} ${s.lastName}`.trim()),
        matricNumber: s.matricNumber,
        totalScore: s.totalScore,
        average: s.average,
        passed: s.passed,
      })),
    });

    const centerSlug = data.centerName.replace(/\s+/g, "-").toLowerCase();
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=CenterReport-${centerSlug}-${data.sessionName.replace(/\//g, "-")}.pdf`,
    );
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};

export const getGlobalReport = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { sessionId } = req.query;
    if (!sessionId) return response(res, 400, "sessionId is required");

    const data = await buildGlobalReport(sessionId as string);

    const pdfBuffer = await generateReportPdf({
      type: "global",
      schoolName: "School of Disciples",
      sessionName: data.sessionName,
      generatedAt: new Date().toISOString().split("T")[0],
      totalStudents: data.totalStudents,
      passedStudents: data.passedStudents,
      failedStudents: data.failedStudents,
      passRate: data.passRate,
      averageScore: data.averageScore,
      bestStudent: {
        name: titleCaseName(`${(data.bestStudent?.studentId as any)?.firstName || ""} ${(data.bestStudent?.studentId as any)?.lastName || ""}`.trim()) || "Unknown",
        matricNumber: (data.bestStudent?.studentId as any)?.matricNumber,
        average: data.bestStudent?.average || 0,
      },
      lowestStudent: {
        name: titleCaseName(`${(data.worstStudent?.studentId as any)?.firstName || ""} ${(data.worstStudent?.studentId as any)?.lastName || ""}`.trim()) || "Unknown",
        matricNumber: (data.worstStudent?.studentId as any)?.matricNumber,
        average: data.worstStudent?.average || 0,
      },
      yearAnalyses: data.yearAnalyses.map((ya) => ({
        yearName: ya.yearName,
        averageScore: ya.averageScore,
        highestScore: ya.highestScore,
        lowestScore: ya.lowestScore,
        totalStudents: ya.totalStudents,
      })),
      centerAnalyses: data.centerAnalyses.map((ca) => ({
        centerName: ca.centerName,
        totalStudents: ca.totalStudents,
        passRate: ca.passRate,
        averageScore: ca.averageScore,
      })),
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=GlobalReport-${data.sessionName.replace(/\//g, "-")}.pdf`,
    );
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};