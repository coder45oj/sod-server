import { NextFunction, Request, Response } from "express";
import stripePackage from "stripe";
import { Req } from "../../types";
import response from "../../utilities/response";
import { createPaymentIntent } from "./service";
import { Model, Schema } from "mongoose";
import { generateMatricNumber } from "../matric/service";
import { User } from "../user/model";
import Payment, { PaymentType } from "./model";
import mailer from "../../service/mailer";
import moment from "moment";
import { paginateQuery } from "../../utilities/pagination";
import { buildQueryOptions } from "../../utilities/buildQueryOptions";
import { hasCompletedIntake } from "../user/intake";
import { Settings } from "../settings/model";
import Transaction, { TransactionType, PaymentMethod, TransactionStatus } from "../transaction/model";
import { confirmTransaction } from "../transaction/service";
import { createNotification } from "../notification/service";
import { NotificationType } from "../notification/model";
import ManualOrder from "../manual-order/model";
import { notifyManualOrderPlaced } from "../manual-order/service";
import Remittance from "../remittance/model";
import { AcademicSession } from "../academic/session/model";
import { resolveCurrentAcademicSession } from "../../utilities/academicSession";

const stripe = new stripePackage(process.env.STRIPE_SECRET_KEY || "");
export interface Config {
  currency: string;
  amount: number;
  user?: string | Schema.Types.ObjectId; // import ObjectId from 'mongodb' or 'mongoose'
  successUrl: string;
  cancelUrl: string;
}

export const userRegistrationPayment = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  const userId = req.user?._id;

  try {
    // Check if user exists
    const user = await User.findById(userId);
    if (!user) {
      return response(res, 404, "User not found");
    }

    if (
      !hasCompletedIntake({
        intakeFormStatus: user.intakeFormStatus,
        intakeFormProgress: user.intakeFormProgress,
      })
    ) {
      return response(
        res,
        400,
        "Please complete your onboarding form before making payment",
      );
    }

    // Check if user has already completed payment
    if (user.paymentStatus === "paid" && user.matricNumber) {
      return response(
        res,
        400,
        "You have already completed your registration payment",
      );
    }

    // Check for existing successful payment in payment records
    const existingPayment = await Payment.findOne({
      studentId: userId,
      status: "paid",
    });

    if (existingPayment) {
      return response(res, 400, "Payment already completed");
    }

    // Fetch registration fee from settings
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({ registrationFee: 2000 });
    }

    const config = {
      user: userId,
      amount: settings.registrationFee,
      currency: "usd",
      successUrl: process.env.BASEURL + "?success=true",
      cancelUrl: process.env.BASEURL + "?success=false",
    };

    const session = await createPaymentIntent(config);
    response(res, 200, "", { url: session.url });
  } catch (error) {
    next(error);
  }
};

export const stripeWebhookHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const sig = req.headers["stripe-signature"];

  try {
    const event = stripe.webhooks.constructEvent(
      req.body,
      sig || "",
      process.env.STRIPE_WEBHOOK_SECRET || "", // Secret from Stripe dashboard
    );
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as any;

      // Extract metadata
      const metadataType = session.metadata?.type;

      let receiptUrl: string | undefined;
      const paymentIntentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id;

      if (paymentIntentId) {
        try {
          const paymentIntent = await stripe.paymentIntents.retrieve(
            paymentIntentId,
            { expand: ["latest_charge"] },
          );
          const latestCharge = paymentIntent.latest_charge;
          if (latestCharge && typeof latestCharge !== "string") {
            receiptUrl = latestCharge.receipt_url || undefined;
          }
        } catch (stripeErr) {
          console.warn("Failed to fetch Stripe receipt URL", stripeErr);
        }
      }

      if (metadataType === "remittance") {
        // --- Remittance Flow ---
        const { coordinatorId, centerId, description, remittanceId } = session.metadata;
        const stripeSessionId = session.id;

        // NEW FLOW: Find pre-created remittance by ID (session resolved at request time)
        if (remittanceId) {
          const remittance = await Remittance.findById(remittanceId);
          if (remittance) {
            if (remittance.status === "paid") {
              return res.status(200).json({ received: true });
            }
            remittance.status = "paid";
            remittance.stripeSessionId = stripeSessionId;
            remittance.confirmedAt = new Date();
            remittance.receiptUrl = receiptUrl;
            await remittance.save();

            const existingTransaction = await Transaction.findOne({ stripeSessionId });
            if (!existingTransaction) {
              const netAmount = remittance.amount;
              const transaction = await Transaction.create({
                type: TransactionType.REMITTANCE,
                amount: netAmount,
                method: PaymentMethod.STRIPE,
                status: TransactionStatus.PENDING,
                createdBy: coordinatorId,
                center: centerId,
                description: description || "School Fees Remittance",
                stripeSessionId,
                zelleReceiptUrl: receiptUrl,
                academicYear: remittance.academicYear,
                sessionId: remittance.sessionId?.toString(),
              });
              await confirmTransaction(transaction._id.toString());

              const sessionLabel = remittance.academicYear ? ` for ${remittance.academicYear} session` : "";
              await createNotification({
                roleRecipient: "admin",
                type: NotificationType.TRANSACTION_CONFIRMED,
                transactionId: transaction._id,
                transactionType: TransactionType.REMITTANCE,
                message: `A coordinator remitted $${(netAmount / 100).toFixed(2)} via Stripe${sessionLabel}.`,
              });
            }

            console.log(`Remittance ${remittanceId} confirmed via Stripe`);
            return res.status(200).json({ received: true });
          }
        }

        // OLD FLOW (backward compat): resolve session from metadata
        const { sessionId: metaSessionId } = session.metadata;
        const oldRemittanceModel = require("../remittance/model").default;
        const existingRemittance = await oldRemittanceModel.findOne({ stripeSessionId });

        let fallbackSessionId, fallbackAcademicYear;
        if (metaSessionId) {
          const s = await AcademicSession.findById(metaSessionId).lean();
          if (s) {
            fallbackSessionId = s._id.toString();
            fallbackAcademicYear = s.name;
          }
        }
        if (!fallbackSessionId) {
          const resolved = await resolveCurrentAcademicSession();
          fallbackSessionId = resolved?.sessionId;
          fallbackAcademicYear = resolved?.academicYear;
        }

        if (!existingRemittance) {
          await oldRemittanceModel.create({
            coordinatorId,
            centerId,
            amount: session.amount_subtotal,
            method: "stripe",
            status: "paid",
            stripeSessionId,
            description: description || "School Fees Remittance",
            confirmedAt: new Date(),
            receiptUrl,
            academicYear: fallbackAcademicYear,
            sessionId: fallbackSessionId,
          });
        }

        const existingTransaction = await Transaction.findOne({ stripeSessionId });
        if (!existingTransaction) {
          const transaction = await Transaction.create({
            type: TransactionType.REMITTANCE,
            amount: session.amount_subtotal,
            method: PaymentMethod.STRIPE,
            status: TransactionStatus.PENDING,
            createdBy: coordinatorId,
            center: centerId,
            description: description || "School Fees Remittance",
            stripeSessionId,
            zelleReceiptUrl: receiptUrl,
            academicYear: fallbackAcademicYear,
            sessionId: fallbackSessionId,
          });
          await confirmTransaction(transaction._id.toString());

          const sessionLabel = fallbackAcademicYear ? ` for ${fallbackAcademicYear} session` : "";
          await createNotification({
            roleRecipient: "admin",
            type: NotificationType.TRANSACTION_CONFIRMED,
            transactionId: transaction._id,
            transactionType: TransactionType.REMITTANCE,
            message: `A coordinator remitted $${(session.amount_subtotal / 100).toFixed(2)} via Stripe${sessionLabel}.`,
          });
        }

        console.log(`Remittance created and confirmed via Stripe`);
        return res.status(200).json({ received: true });

      } else if (metadataType === "manual_order") {
        // --- Manual Order Flow ---
        const { orderId } = session.metadata;
        const stripeSessionId = session.id;

        const order = await ManualOrder.findById(orderId);
        if (!order) {
          return res.status(404).json({ message: "Manual order not found" });
        }

        // Only announce the order the first time we see the payment land —
        // Stripe retries webhooks, and an abandoned checkout never gets here.
        if (order.status !== "paid") {
          order.status = "paid";
          order.stripeSessionId = stripeSessionId;
          order.receiptUrl = receiptUrl;
          order.confirmedAt = new Date();
          await order.save();
        }

        // Gated on its own flag rather than on `status`, so a retry that lands
        // after an attempt died between the save and the emails still notifies
        // instead of silently skipping.
        if (!order.notifiedAt) {
          await notifyManualOrderPlaced(order);
          order.notifiedAt = new Date();
          await order.save();
        }

        const existingTransaction = await Transaction.findOne({ stripeSessionId });
        if (!existingTransaction) {
          const netAmount = order.amount;
          const transaction = await Transaction.create({
            type: TransactionType.MANUAL_ORDER,
            amount: netAmount,
            method: PaymentMethod.STRIPE,
            status: TransactionStatus.PENDING,
            createdBy: order.coordinatorId.toString(),
            center: order.centerId.toString(),
            description: `Manual Books Order - ${order.centerName}`,
            stripeSessionId,
            zelleReceiptUrl: receiptUrl,
            metadata: { orderId: order._id.toString() },
          });
          await confirmTransaction(transaction._id.toString());

          await createNotification({
            roleRecipient: "admin",
            type: NotificationType.TRANSACTION_CONFIRMED,
            transactionId: transaction._id,
            transactionType: TransactionType.MANUAL_ORDER,
            message: `A manual order payment of $${(netAmount / 100).toFixed(2)} was received via Stripe.`,
          });
        }

        console.log(`Manual order created and confirmed via Stripe`);
        return res.status(200).json({ received: true });

      } else {
        // --- Student Registration Flow ---
        const userId = session.metadata?.user;
        if (!userId)
          return res
            .status(400)
            .json({ message: "User ID missing in session metadata" });
        const student = await User.findById(userId);
        if (!student)
          return res.status(404).json({ message: "Student not found" });

        const existingPayment = await Payment.findOne({
          stripeSessionId: session.id,
        });

        // Use the student's admission session (what they registered for), not the current academic session
        let academicYear: string | undefined;
        if (student.admissionSessionId) {
          const admissionSession = await AcademicSession.findById(student.admissionSessionId).select("name").lean();
          if (admissionSession) academicYear = admissionSession.name;
        } else {
          // Fallback for legacy users without admissionSessionId
          const resolved = await resolveCurrentAcademicSession();
          academicYear = resolved?.academicYear;
        }
        const netAmount = session.metadata?.registrationNetAmount
          ? Number(session.metadata.registrationNetAmount)
          : session.amount_subtotal;

        if (!existingPayment) {
          await Payment.create({
            studentId: student?._id,
            stripeSessionId: session.id,
            amount: netAmount,
            status: "paid",
            receiptUrl,
            description: "Registration Fee",
            paymentType: "registration",
            paidAt: new Date(),
            academicYear,
            sessionId: student.admissionSessionId,
          });
        }

        const existingTransaction = await Transaction.findOne({ stripeSessionId: session.id });
        if (!existingTransaction) {
          const transaction = await Transaction.create({
            type: TransactionType.REGISTRATION,
            amount: netAmount,
            method: PaymentMethod.STRIPE,
            status: TransactionStatus.PENDING,
            createdBy: student._id.toString(),
            center: student.center?.toString(),
            description: "Registration Fee",
            stripeSessionId: session.id,
            zelleReceiptUrl: receiptUrl,
            academicYear,
            sessionId: student.admissionSessionId,
          });
          await confirmTransaction(transaction._id.toString());
        }

        console.log(`Registration payment created and confirmed via Stripe`);
        return res.status(200).json({ received: true });
      }
    } else {
      res.status(200).json({ received: true });
    }
  } catch (error) {
    next(error);
  }
};

export const getPaymentHistory = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  const userId = req.user?._id;
  const {
    page,
    limit,
    search,
    searchFields = "",
    sortBy,
    order,
    ...filters
  } = req.query;
  try {
    const { query, sort } = buildQueryOptions<PaymentType>(req.query, [
      "amount",
      "paidAt",
      "status",
    ]);

    // Role-based access control for fetching payments
    if (req.user?.type === "user") {
      // Regular users can only see their own payments
      query.studentId = userId;
    } else if (req.user?.type === "coordinator") {
      if (!req.user.center) {
        return response(
          res,
          403,
          "You are not assigned to any center yet. Please contact admin.",
        );
      }

      // Coordinators can only see payments of students in their center
      if (
        req.query.center &&
        req.query.center !== req.user.center?.toString()
      ) {
        return response(
          res,
          403,
          "You can only view payments in your own center",
        );
      }

      const targetCenter = req.user.center;
      if (targetCenter) {
        const usersInCenter = await User.find(
          { center: targetCenter },
          "_id",
        ).lean();
        const userIds = usersInCenter.map((u) => u._id);
        query.studentId = { $in: userIds };
      }
    } else if (req.user?.type === "admin" || req.user?.type === "super") {
      // Admins can filter by center if provided
      if (req.query.center) {
        const usersInCenter = await User.find(
          { center: req.query.center },
          "_id",
        ).lean();
        const userIds = usersInCenter.map((u) => u._id);
        query.studentId = { $in: userIds };
      }
    }

    // Academic year filter – exact match
    if (req.query.academicYear && typeof req.query.academicYear === "string") {
      (query as any).academicYear = req.query.academicYear;
    }
    if (req.query.sessionId && typeof req.query.sessionId === "string") {
      (query as any).sessionId = req.query.sessionId;
    }

    // Search by student name
    if (req.query.search && typeof req.query.search === "string") {
      const search = req.query.search as string;
      const nameParts = search.split(" ").filter(Boolean);
      const nameRegex = nameParts.map((p) => new RegExp(p, "i"));

      const matchingUsers = await User.find({
        $and: [
          ...(nameParts.length > 1
            ? [
                {
                  $or: [
                    { firstName: { $regex: nameParts[0] } },
                    { lastName: { $regex: nameParts[nameParts.length - 1] } },
                  ],
                },
              ]
            : [{ $or: [{ firstName: { $regex: nameParts[0] } }, { lastName: { $regex: nameParts[0] } }] }]),
        ],
      })
        .select("_id")
        .lean();

      const matchingIds = matchingUsers.map((u) => u._id);

      if (matchingIds.length > 0) {
        if (query.studentId) {
          const existingIds =
            "$in" in (query.studentId as any)
              ? (query.studentId as any).$in
              : [query.studentId];
          (query as any).studentId = {
            $in: existingIds.filter((id: any) =>
              matchingIds.some((mid) => mid.toString() === id.toString()),
            ),
          };
        } else {
          (query as any).studentId = { $in: matchingIds };
        }
      } else {
        // No users matched the search — return empty
        (query as any).studentId = { $in: [] };
      }
    }

    const result = await paginateQuery(Payment, query, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      sort,
      populate: {
        path: "studentId",
        populate: {
          path: "center",
        },
      },
      lean: true,
    });
    response(res, 200, "payments fetched successfully", result);
  } catch (err: any) {
    next(err);
  }
};

export const getUserPaymentHistory = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  const requestingUser = req.user;
  const targetUserId = req.params.userId;

  try {
    // Verify target user exists
    const targetUser = await User.findById(targetUserId);
    if (!targetUser) {
      return response(res, 404, "User not found");
    }

    // Check access permissions
    const isAdmin =
      requestingUser?.type === "admin" || requestingUser?.type === "super";
    const isOwner = requestingUser?._id.toString() === targetUserId;
    const isCoordinator =
      requestingUser?.type === "coordinator" &&
      Boolean(requestingUser?.center) &&
      requestingUser?.center?.toString() === targetUser.center?.toString();

    if (!isAdmin && !isOwner && !isCoordinator) {
      return response(
        res,
        403,
        "You do not have permission to view this user's payment history",
      );
    }

    // Fetch payment history for the specific user
    const { query, sort } = buildQueryOptions<PaymentType>(req.query, [
      "amount",
      "paidAt",
      "status",
    ]);

    // Override query to filter by specific user
    query.studentId = targetUserId;

    const result = await paginateQuery(Payment, query, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      sort,
      populate: {
        path: "studentId",
        populate: {
          path: "center",
        },
      },
      lean: true,
    });

    response(res, 200, "User payment history fetched successfully", result);
  } catch (err: any) {
    next(err);
  }
};

export const adminDeletePayment = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    const payment = await Payment.findByIdAndDelete(id);
    if (!payment) return response(res, 404, "Payment not found");
    response(res, 200, "Payment deleted successfully");
  } catch (err) {
    next(err);
  }
};
