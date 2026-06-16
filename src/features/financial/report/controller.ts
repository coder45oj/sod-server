import { NextFunction, Response } from "express";
import { Req } from "../../../types";
import response from "../../../utilities/response";
import { buildPaymentReport, buildRemittanceReport } from "./service";
import {
  generatePaymentReportPdf,
  generateRemittanceReportPdf,
} from "./pdf.service";

export const getPaymentReportPdf = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { academicYear, sessionId, center } = req.query;
    let centerId = (center as string) || undefined;

    if (req.user?.type === "coordinator") {
      centerId = req.user.center?.toString() || centerId;
    }

    const data = await buildPaymentReport({
      academicYear: (academicYear as string) || undefined,
      sessionId: (sessionId as string) || undefined,
      centerId,
      userRole: req.user?.type || "",
      userId: req.user?._id?.toString(),
    });

    const pdfBuffer = await generatePaymentReportPdf(data);

    const filename = `FinancialReport-${academicYear || "All"}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=${filename}`,
    );
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};

export const getRemittanceReportPdf = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { academicYear, sessionId, center } = req.query;
    let centerId = (center as string) || undefined;

    if (req.user?.type === "coordinator") {
      centerId = req.user.center?.toString() || centerId;
    }

    const data = await buildRemittanceReport({
      academicYear: (academicYear as string) || undefined,
      sessionId: (sessionId as string) || undefined,
      centerId,
      userRole: req.user?.type || "",
      userId: req.user?._id?.toString(),
    });

    const pdfBuffer = await generateRemittanceReportPdf(data);

    const filename = `RemittanceReport-${academicYear || "All"}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=${filename}`,
    );
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};
