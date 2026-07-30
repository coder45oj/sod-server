import mongoose from "mongoose";
import { NextFunction, Response } from "express";
import stripePackage from "stripe";
import { Req } from "../../types";
import response from "../../utilities/response";
import ManualOrder, { ManualOrderType } from "./model";
import { paginateQuery } from "../../utilities/pagination";
import { buildQueryOptions } from "../../utilities/buildQueryOptions";
import { fileUploader } from "../../middleware/file-handler";
import Center from "../center/model";
import mailer from "../../service/mailer";
import { User } from "../user/model";
import { Settings } from "../settings/model";
import { resolveCurrentAcademicSession } from "../../utilities/academicSession";
import { titleCaseName } from "../../utilities/helpers";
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
import { createNotification } from "../notification/service";
import { NotificationType } from "../notification/model";
import {
  getStripeFeeConfig,
  calculateGrossAmount,
} from "../../utilities/stripeFee";

const stripe = new stripePackage(process.env.STRIPE_SECRET_KEY || "");

const getManualOrderUnitPrice = async (): Promise<number> => {
  try {
    const settings = await Settings.findOne();
    return settings?.manualOrderFee ?? 7500;
  } catch {
    return 7500;
  }
};

const formatMoney = (amount: number) =>
  `$${(amount / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const normalizeOrder = async (order: ManualOrderType) => {
  const centerDoc = await Center.findById(order.centerId).lean();
  const coordinatorDoc = await User.findById(order.coordinatorId)
    .select("firstName lastName email")
    .lean();

  const coordinatorName = coordinatorDoc
    ? titleCaseName(`${coordinatorDoc.firstName || ""} ${coordinatorDoc.lastName || ""}`.trim())
    : order.coordinatorName;

  return {
    ...order.toObject(),
    centerName: centerDoc?.name || order.centerName,
    coordinatorName,
  };
};

const sendCoordinatorReceipt = async (order: ManualOrderType, firstName?: string) => {
  try {
    await mailer(
      order.coordinatorEmail,
      "Manual Books Order Confirmation",
      {
        firstName: firstName || "",
        name: order.coordinatorName,
        centerName: order.centerName,
        zone: order.zone,
        amount: formatMoney(order.amount),
        quantity: order.quantity,
        paymentMethod: order.paymentMethod.toUpperCase(),
        mailingAddress: order.mailingAddress,
        concerns: order.concerns || "None",
        date: new Date().toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
        status: order.status,
      },
      "manual_order_receipt",
    );
  } catch (error) {
    console.warn("Failed to send manual order receipt email:", error);
  }
};

const notifyAdmin = async (order: ManualOrderType) => {
  const adminEmail = process.env.ADMIN_EMAIL || process.env.MAIL_SENDER || "";
  if (!adminEmail) return;

  try {
    await mailer(
      adminEmail,
      `Manual Books Order – ${order.centerName}`,
      {
        name: order.coordinatorName,
        email: order.coordinatorEmail,
        centerName: order.centerName,
        zone: order.zone,
        phone: order.phone,
        zonalCoordinatorName: order.zonalRegionalCoordinatorName,
        quantity: order.quantity,
        amount: formatMoney(order.amount),
        mailingAddress: order.mailingAddress,
        concerns: order.concerns || "None",
        paymentMethod: order.paymentMethod.toUpperCase(),
        status: order.status,
        dashboardUrl: (process.env.BASEURL || "") + "/dashboard",
        date: new Date().toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
      },
      "manual_order_admin_notify",
    );
  } catch (error) {
    console.warn("Failed to send admin manual order email:", error);
  }
};

const createOrderBase = async (
  req: Req,
  res: Response,
  paymentMethod: "stripe" | "zelle",
  status: ManualOrderType["status"],
) => {
  const {
    centerName,
    zone,
    phone,
    zonalRegionalCoordinatorName,
    quantity,
    mailingAddress,
    concerns,
  } = req.body as Record<string, unknown>;

  const coordinatorId = req.user?._id;
  const centerId = req.user?.center;

  if (!coordinatorId) {
    return response(res, 401, "Unauthorized");
  }
  if (!centerId) {
    return response(
      res,
      400,
      "You are not assigned to any center. Please contact admin.",
    );
  }

  const numericQuantity = Number(quantity);
  if (!centerName || !String(centerName).trim()) {
    return response(res, 400, "Center name is required");
  }
  if (!zone || !String(zone).trim()) {
    return response(res, 400, "Zone is required");
  }
  if (!phone || !String(phone).trim()) {
    return response(res, 400, "Phone number is required");
  }
  if (
    !zonalRegionalCoordinatorName ||
    !String(zonalRegionalCoordinatorName).trim()
  ) {
    return response(
      res,
      400,
      "SOD zonal/regional coordinator name is required",
    );
  }
  if (!numericQuantity || numericQuantity < 1) {
    return response(res, 400, "Quantity must be at least 1");
  }
  if (!mailingAddress || !String(mailingAddress).trim()) {
    return response(res, 400, "Mailing address is required");
  }

  const coordinatorDoc = await User.findById(coordinatorId)
    .select("firstName lastName email")
    .lean();
  const centerDoc = await Center.findById(centerId).lean();
  if (!coordinatorDoc) {
    return response(res, 404, "Coordinator not found");
  }
  if (!centerDoc) {
    return response(res, 404, "Center not found");
  }

  const unitPrice = await getManualOrderUnitPrice();
  const amount = numericQuantity * unitPrice;
  const { sessionId, academicYear } = (await resolveCurrentAcademicSession()) || {};
  const order = await ManualOrder.create({
    coordinatorId,
    coordinatorEmail: coordinatorDoc.email,
    coordinatorName:
      titleCaseName(`${coordinatorDoc.firstName || ""} ${coordinatorDoc.lastName || ""}`.trim()) ||
      coordinatorDoc.email,
    centerId,
    centerName: String(centerName).trim(),
    zone: String(zone).trim(),
    phone: String(phone).trim(),
    zonalRegionalCoordinatorName: String(zonalRegionalCoordinatorName).trim(),
    quantity: numericQuantity,
    unitPrice,
    amount,
    mailingAddress: String(mailingAddress).trim(),
    concerns: typeof concerns === "string" ? concerns.trim() : "",
    paymentMethod,
    status,
    academicYear,
    sessionId,
  });

  return { order, amount };
};

export const createStripeManualOrder = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await createOrderBase(req, res, "stripe", "pending_payment");
    if (!("order" in result)) return result;

    const { order, amount } = result;
    const config = await getStripeFeeConfig();
    const grossAmount = calculateGrossAmount(amount, config.percentage, config.fixedFee);
    const stripeFee = grossAmount - amount;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: `Manual Books Order - ${order.centerName}`,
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
        type: "manual_order",
        orderId: order._id.toString(),
        netAmount: amount.toString(),
      },
      mode: "payment",
      success_url:
        (process.env.BASEURL || "") + "/dashboard/manual-order?success=true",
      cancel_url:
        (process.env.BASEURL || "") + "/dashboard/manual-order?success=false",
    });

    order.stripeSessionId = session.id;
    await order.save();

    await sendCoordinatorReceipt(order, (req.user as any)?.firstName);
    await notifyAdmin(order);

    await createNotification({
      roleRecipient: "admin",
      type: NotificationType.ORDER_PLACED,
      message: `New manual order placed by ${order.coordinatorName} — ${order.centerName}.`,
    });

    return response(res, 200, "Stripe checkout session created", {
      url: session.url,
      order: await normalizeOrder(order),
    });
  } catch (error) {
    next(error);
  }
};

export const getManualOrderZelleDetails = async (
  _req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const settings = await Settings.findOne();
    if (!settings?.manualOrderZelleEmail || !settings?.manualOrderZelleName) {
      return response(res, 404, "Admin has not configured manual order Zelle payment details yet.");
    }
    response(res, 200, "Manual order Zelle details fetched", {
      email: settings.manualOrderZelleEmail,
      name: settings.manualOrderZelleName,
    });
  } catch (error) {
    next(error);
  }
};

export const createZelleManualOrder = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    // Validate manual-order Zelle details exist
    const settings = await Settings.findOne();
    if (!settings?.manualOrderZelleEmail || !settings?.manualOrderZelleName) {
      return response(res, 400, "Admin has not configured manual order Zelle payment details yet.");
    }

    const result = await createOrderBase(
      req,
      res,
      "zelle",
      "pending_confirmation",
    );
    if (!("order" in result)) return result;

    const { order } = result;

    // Create a transaction record
    await createTransaction({
      type: TransactionType.MANUAL_ORDER,
      amount: order.amount,
      method: PaymentMethod.ZELLE,
      status: TransactionStatus.PENDING,
      createdBy: order.coordinatorId.toString(),
      center: order.centerId.toString(),
      description: `Manual Books Order - ${order.centerName}`,
      metadata: { orderId: order._id.toString() },
    });

    await sendCoordinatorReceipt(order, (req.user as any)?.firstName);
    await notifyAdmin(order);

    return response(res, 201, "Manual order submitted successfully", {
      order: await normalizeOrder(order),
    });
  } catch (error) {
    next(error);
  }
};

export const getManualOrders = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { query, sort } = buildQueryOptions<ManualOrderType>(req.query, [
      "createdAt",
      "amount",
      "quantity",
      "status",
      "paymentMethod",
      "centerName",
      "academicYear",
    ]);

    if (req.user?.type === "coordinator") {
      query.coordinatorId = req.user._id;
    }

    if (req.query.academicYear) {
      (query as any).academicYear = req.query.academicYear;
    }
    if (req.query.sessionId) {
      (query as any).sessionId = req.query.sessionId;
    }

    if (
      (req.user?.type === "admin" || req.user?.type === "super") &&
      req.query.center
    ) {
      (query as any).centerId = req.query.center;
    }

    if (req.query.coordinator) {
      (query as any).coordinatorId = req.query.coordinator;
    }

    if (req.query.dateFrom || req.query.dateTo) {
      (query as any).createdAt = {};
      if (req.query.dateFrom) {
        (query as any).createdAt.$gte = new Date(req.query.dateFrom as string);
      }
      if (req.query.dateTo) {
        (query as any).createdAt.$lte = new Date(req.query.dateTo as string);
      }
    }

    const result = await paginateQuery(ManualOrder, query, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      sort: sort || { createdAt: -1 },
      populate: [
        { path: "coordinatorId", select: "firstName lastName email" },
        { path: "centerId", select: "name address city state" },
        { path: "confirmedBy", select: "firstName lastName" },
      ],
      lean: true,
    });

    return response(res, 200, "Manual orders fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

export const confirmManualOrder = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const order = await ManualOrder.findById(req.params.id);
    if (!order) return response(res, 404, "Manual order not found");
    if (order.status === "paid") {
      return response(res, 400, "Manual order is already confirmed");
    }

    order.status = "paid";
    order.confirmedBy = req.user?._id;
    order.confirmedAt = new Date();
    await order.save();

    // Find and confirm transaction
    const transaction = await Transaction.findOne({
      type: TransactionType.MANUAL_ORDER,
      $or: [
        { "metadata.orderId": order._id.toString() },
        {
          createdBy: order.coordinatorId,
          amount: order.amount,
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

    const coordUser = await User.findById(order.coordinatorId).select("firstName").lean();
    await sendCoordinatorReceipt(order, (coordUser as any)?.firstName);
    return response(res, 200, "Manual order confirmed successfully", {
      order,
    });
  } catch (error) {
    next(error);
  }
};

export const uploadManualOrderReceipt = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    const order = await ManualOrder.findById(id);
    if (!order) return response(res, 404, "Manual order not found");

    const isAdmin = req.user?.type === "admin" || req.user?.type === "super";
    if (
      !isAdmin &&
      order.coordinatorId.toString() !== req.user?._id?.toString()
    ) {
      return response(
        res,
        403,
        "You do not have permission to update this manual order",
      );
    }

    if (!req.file) return response(res, 400, "No file uploaded");

    const upload = await fileUploader(req.file.buffer, req.file.originalname);
    if (!upload.status) {
      return response(res, 400, upload.message || "Upload failed");
    }

    const secureUrl =
      (upload.data as any)?.secure_url || (upload.data as any)?.url;
    order.receiptUrl = secureUrl;
    await order.save();

    const Transaction = mongoose.models.Transaction;
    if (Transaction) {
      await Transaction.findOneAndUpdate(
        {
          type: "manual_order",
          $or: [
            { "metadata.orderId": order._id.toString() },
            {
              createdBy: order.coordinatorId,
              amount: order.amount,
              status: "pending",
            },
          ],
        },
        { zelleReceiptUrl: secureUrl },
      );
    }

    return response(res, 200, "Receipt uploaded successfully", { order });
  } catch (error) {
    next(error);
  }
};

export const adminDeleteManualOrder = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    const order = await ManualOrder.findByIdAndDelete(id);
    if (!order) return response(res, 404, "Manual order not found");
    response(res, 200, "Manual order deleted successfully");
  } catch (error) {
    next(error);
  }
};
