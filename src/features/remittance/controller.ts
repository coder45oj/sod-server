import mongoose from "mongoose";
import { NextFunction, Response } from "express";
import stripePackage from "stripe";
import { Req } from "../../types";
import response from "../../utilities/response";
import Remittance, { RemittanceType } from "./model";
import { Settings } from "../settings/model";
import { paginateQuery } from "../../utilities/pagination";
import { buildQueryOptions } from "../../utilities/buildQueryOptions";
import { parser, fileUploader } from "../../middleware/file-handler";
import { titleCaseName } from "../../utilities/helpers";
import Center from "../center/model";
import mailer from "../../service/mailer";
import Transaction, {
  TransactionType,
  PaymentMethod,
  TransactionStatus,
} from "../transaction/model";
import {
  createTransaction,
  confirmTransaction,
  rejectTransaction,
} from "../transaction/service";
import { AcademicSession } from "../academic/session/model";
import { resolveCurrentAcademicSession } from "../../utilities/academicSession";
import {
  getStripeFeeConfig,
  calculateGrossAmount,
} from "../../utilities/stripeFee";

const stripe = new stripePackage(process.env.STRIPE_SECRET_KEY || "");

/**
 * POST /remittance/stripe
 * Coordinator creates a Stripe Checkout session to remit funds to admin.
 */
export const createStripeRemittance = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  const { amount, description, sessionId: bodySessionId } = req.body;
  const coordinatorId = req.user?._id;
  const centerId = req.user?.center;
  const remittanceDescription =
    typeof description === "string" ? description.trim() : "";

  try {
    if (!centerId) {
      return response(
        res,
        400,
        "You are not assigned to any center. Please contact admin.",
      );
    }

    if (!amount || typeof amount !== "number" || amount <= 0) {
      return response(res, 400, "A valid amount (in cents) is required.");
    }

    if (!remittanceDescription) {
      return response(res, 400, "A description is required.");
    }

    let remitSessionId, academicYear;
    if (bodySessionId) {
      const s = await AcademicSession.findById(bodySessionId).lean();
      if (!s) return response(res, 404, "Session not found");
      if (!s.isCurrent && !s.activatedAt) {
        return response(res, 400, "Can only remit for active or past sessions");
      }
      remitSessionId = s._id.toString();
      academicYear = s.name;
    } else {
      const resolved = await resolveCurrentAcademicSession();
      remitSessionId = resolved?.sessionId;
      academicYear = resolved?.academicYear;
    }

    // Create a pending remittance so the session is resolved at request time
    // (not in the webhook, which was unreliable due to metadata parsing)
    const remittance = await Remittance.create({
      coordinatorId,
      centerId,
      amount,
      method: "stripe",
      status: "pending_confirmation",
      description: remittanceDescription,
      academicYear,
      sessionId: remitSessionId,
    });

    const feeConfig = await getStripeFeeConfig();
    const grossAmount = calculateGrossAmount(amount, feeConfig.percentage, feeConfig.fixedFee);
    const stripeFee = grossAmount - amount;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: remittanceDescription,
            },
            unit_amount: amount,
          },
          quantity: 1,
        },
        ...(stripeFee > 0
          ? [
              {
                price_data: {
                  currency: "usd",
                  product_data: {
                    name: "Stripe processing fee",
                  },
                  unit_amount: stripeFee,
                },
                quantity: 1,
              },
            ]
          : []),
      ],
      metadata: {
        type: "remittance",
        remittanceId: remittance._id.toString(),
        coordinatorId: coordinatorId ? coordinatorId.toString() : "",
        centerId: centerId.toString(),
        description: remittanceDescription,
        netAmount: amount.toString(),
        ...(bodySessionId ? { sessionId: bodySessionId } : {}),
      },
      mode: "payment",
      success_url:
        (process.env.BASEURL || "") + "/dashboard/credit-admin?success=true",
      cancel_url:
        (process.env.BASEURL || "") + "/dashboard/credit-admin?success=false",
    });

    response(res, 200, "Stripe checkout session created", { url: session.url });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /remittance/zelle
 * Coordinator submits a Zelle remittance (manual payment).
 * Returns admin's Zelle details for the coordinator to send payment.
 */
export const createZelleRemittance = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  const { amount, description, sessionId: bodySessionId } = req.body;
  const coordinatorId = req.user?._id;
  const centerId = req.user?.center;
  const remittanceDescription =
    typeof description === "string" ? description.trim() : "";

  try {
    if (!centerId) {
      return response(
        res,
        400,
        "You are not assigned to any center. Please contact admin.",
      );
    }

    if (!amount || typeof amount !== "number" || amount <= 0) {
      return response(res, 400, "A valid amount (in cents) is required.");
    }

    if (!remittanceDescription) {
      return response(res, 400, "A description is required.");
    }

    let sessionId, academicYear;
    if (bodySessionId) {
      const s = await AcademicSession.findById(bodySessionId).lean();
      if (!s) return response(res, 404, "Session not found");
      if (!s.isCurrent && !s.activatedAt) {
        return response(res, 400, "Can only remit for active or past sessions");
      }
      sessionId = s._id.toString();
      academicYear = s.name;
    } else {
      const resolved = await resolveCurrentAcademicSession();
      sessionId = resolved?.sessionId;
      academicYear = resolved?.academicYear;
    }

    // Fetch admin Zelle details from settings
    const settings = await Settings.findOne();
    if (!settings?.zelleEmail || !settings?.zelleName) {
      return response(
        res,
        400,
        "Admin has not configured Zelle payment details yet. Please contact admin.",
      );
    }

    // Create a remittance record
    const remittance = await Remittance.create({
      coordinatorId,
      centerId,
      amount,
      method: "zelle",
      status: "pending_confirmation",
      description: remittanceDescription,
      academicYear,
      sessionId,
    });

    // Create a transaction record
    await createTransaction({
      type: TransactionType.REMITTANCE,
      amount,
      method: PaymentMethod.ZELLE,
      status: TransactionStatus.PENDING,
      createdBy: coordinatorId ? coordinatorId.toString() : "",
      center: centerId ? centerId.toString() : undefined,
      description: remittanceDescription,
      sessionId,
      academicYear,
      metadata: { remittanceId: remittance._id.toString() },
    });

    // Notify admin of new Zelle remittance (fire-and-forget)
    try {
      const centerDoc = await Center.findById(centerId).lean();
      const rawName =
        `${(req.user as any)?.firstName || ""} ${(req.user as any)?.lastName || ""}`.trim();
      const coordinatorName = rawName ? titleCaseName(rawName) : "Coordinator";
      mailer(
        process.env.ADMIN_EMAIL || "",
        `New Zelle Remittance – ${(centerDoc as any)?.name || "Unknown Center"}`,
        {
          coordinatorName,
          centerName: (centerDoc as any)?.name || "Unknown Center",
          amount: (amount / 100).toFixed(2),
          description: remittanceDescription,
          academicYear: academicYear || "N/A",
          date: new Date().toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          }),
          dashboardUrl:
            (process.env.BASEURL || "") + "/dashboard/payments/approvals",
        },
        "zelle_remittance_notify",
      ).catch((err: any) =>
        console.warn("Admin Zelle notification email failed:", err),
      );
    } catch (emailSetupErr) {
      console.warn(
        "Failed to prepare admin notification email:",
        emailSetupErr,
      );
    }

    response(
      res,
      201,
      "Zelle remittance submitted. Awaiting admin confirmation.",
      {
        remittance,
      },
    );
  } catch (error) {
    next(error);
  }
};

/**
 * GET /remittance/zelle-details
 * Coordinator fetches admin's Zelle details (to show before submitting).
 */
export const getZelleDetails = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const settings = await Settings.findOne();
    if (!settings?.zelleEmail || !settings?.zelleName) {
      return response(
        res,
        404,
        "Admin has not configured Zelle payment details yet.",
      );
    }

    response(res, 200, "Zelle details fetched", {
      email: settings.zelleEmail,
      name: settings.zelleName,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /remittance
 * Coordinators see their own remittances; admins see all. Paginated.
 */
export const getRemittances = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { query, sort } = buildQueryOptions<RemittanceType>(req.query, [
      "amount",
      "method",
      "status",
      "createdAt",
    ]);

    if (req.user?.type === "coordinator") {
      query.coordinatorId = req.user._id;
    }

    // Allow filtering by status for admins
    if (req.query.status) {
      query.status = req.query.status;
    }

    // Academic year filter – exact match
    if (req.query.academicYear && typeof req.query.academicYear === "string") {
      (query as any).academicYear = req.query.academicYear;
    }
    if (req.query.sessionId && typeof req.query.sessionId === "string") {
      (query as any).sessionId = req.query.sessionId;
    }

    // Center filter – admins only, filter remittances by centerId
    if (
      (req.user?.type === "admin" || req.user?.type === "super") &&
      req.query.center &&
      typeof req.query.center === "string"
    ) {
      (query as any).centerId = req.query.center;
    }

    const result = await paginateQuery(Remittance, query, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      sort: sort || { createdAt: -1 },
      populate: [
        { path: "coordinatorId", select: "firstName lastName email" },
        { path: "centerId", select: "name" },
        { path: "confirmedBy", select: "firstName lastName" },
      ],
      lean: true,
    });

    response(res, 200, "Remittances fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /remittance/summary
 * Aggregated totals across all remittances matching the same filters as
 * getRemittances (coordinator scoping, session, center, status).
 */
export const getRemittanceSummary = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const query: any = {};

    if (req.user?.type === "coordinator") {
      query.coordinatorId = req.user._id;
    }

    if (req.query.status) {
      query.status = req.query.status;
    }
    if (req.query.sessionId && typeof req.query.sessionId === "string") {
      query.sessionId = req.query.sessionId;
    }
    if (
      (req.user?.type === "admin" || req.user?.type === "super") &&
      req.query.center &&
      typeof req.query.center === "string"
    ) {
      query.centerId = req.query.center;
    }

    const [totalItems, paid, pending] = await Promise.all([
      Remittance.countDocuments(query),
      Remittance.aggregate([
        { $match: { ...query, status: "paid" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      Remittance.aggregate([
        { $match: { ...query, status: "pending_confirmation" } },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            total: { $sum: "$amount" },
          },
        },
      ]),
    ]);

    response(res, 200, "Remittance summary fetched", {
      totalItems,
      totalRemitted: paid[0]?.total ?? 0,
      pendingCount: pending[0]?.count ?? 0,
      pendingAmount: pending[0]?.total ?? 0,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /remittance/:id/confirm
 * Admin confirms a pending Zelle remittance.
 */
export const confirmRemittance = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const remittance = await Remittance.findById(req.params.id);

    if (!remittance) {
      return response(res, 404, "Remittance not found");
    }

    if (remittance.status !== "pending_confirmation") {
      return response(
        res,
        400,
        `Cannot confirm a remittance with status "${remittance.status}"`,
      );
    }

    remittance.status = "paid";
    remittance.confirmedBy = req.user?._id;
    remittance.confirmedAt = new Date();
    await remittance.save();

    // Delegate to new transaction service if it exists
    const transaction = await Transaction.findOne({
      type: TransactionType.REMITTANCE,
      $or: [
        { "metadata.remittanceId": remittance._id.toString() },
        {
          createdBy: remittance.coordinatorId,
          amount: remittance.amount,
          status: TransactionStatus.PENDING,
        },
      ],
    });
    if (transaction) {
      await confirmTransaction(
        transaction._id.toString(),
        req.user?._id?.toString(),
      );
    }

    response(res, 200, "Remittance confirmed successfully", remittance);
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /remittance/:id/receipt
 * Upload a payment receipt image/PDF for a remittance (coordinator or admin).
 */
export const uploadRemittanceReceipt = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    const remittance = await Remittance.findById(id);

    if (!remittance) {
      return response(res, 404, "Remittance not found");
    }

    const isAdmin = req.user?.type === "admin" || req.user?.type === "super";
    if (
      !isAdmin &&
      remittance.coordinatorId.toString() !== req.user?._id?.toString()
    ) {
      return response(
        res,
        403,
        "You do not have permission to update this remittance",
      );
    }

    if (!req.file) {
      return response(res, 400, "No file uploaded");
    }

    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "application/pdf",
    ];
    if (!allowed.includes(req.file.mimetype)) {
      return response(
        res,
        400,
        "Only images (JPEG, PNG, WebP, GIF) and PDFs are allowed",
      );
    }

    const { status, data, message } = await fileUploader(
      req.file.buffer,
      req.file.originalname,
    );

    if (!status) {
      return response(
        res,
        400,
        message || "Failed to upload receipt to storage",
      );
    }

    const secureUrl = (data as any)?.secure_url || (data as any)?.url;
    remittance.receiptImageUrl = secureUrl;
    await remittance.save();

    const Transaction = mongoose.models.Transaction;
    if (Transaction) {
      await Transaction.findOneAndUpdate(
        {
          createdBy: remittance.coordinatorId,
          amount: remittance.amount,
          status: "pending",
          type: "remittance",
        },
        { zelleReceiptUrl: secureUrl },
      );
    }

    response(res, 200, "Receipt uploaded successfully", remittance);
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /remittance/:id/reject
 * Admin rejects a pending remittance.
 */
export const rejectRemittance = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  const { reason } = req.body;

  try {
    const remittance = await Remittance.findById(req.params.id);

    if (!remittance) {
      return response(res, 404, "Remittance not found");
    }

    if (remittance.status !== "pending_confirmation") {
      return response(
        res,
        400,
        `Cannot reject a remittance with status "${remittance.status}"`,
      );
    }

    remittance.status = "rejected";
    remittance.rejectedReason = reason || "Rejected by admin";
    await remittance.save();

    // Delegate to new transaction service if it exists
    const transaction = await Transaction.findOne({
      type: TransactionType.REMITTANCE,
      $or: [
        { "metadata.remittanceId": remittance._id.toString() },
        {
          createdBy: remittance.coordinatorId,
          amount: remittance.amount,
          status: TransactionStatus.PENDING,
        },
      ],
    });
    if (transaction) {
      await rejectTransaction(
        transaction._id.toString(),
        reason || "Rejected by admin",
      );
    }

    response(res, 200, "Remittance rejected", remittance);
  } catch (error) {
    next(error);
  }
};

export const adminDeleteRemittance = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    const remittance = await Remittance.findByIdAndDelete(id);
    if (!remittance) return response(res, 404, "Remittance not found");
    response(res, 200, "Remittance deleted successfully");
  } catch (error) {
    next(error);
  }
};
