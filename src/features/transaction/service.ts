import mongoose from "mongoose";
import Transaction, { ITransaction, TransactionStatus, TransactionType, PaymentMethod } from "./model";
import { createNotification, markNotificationsByTransactionAsRead } from "../notification/service";
import { NotificationType } from "../notification/model";
import Registration from "../registration/model";
import { AcademicSession } from "../academic/session/model";
import { User } from "../user/model";
import mailer from "../../service/mailer";
import Center from "../center/model";
import stripePackage from "stripe";
import moment from "moment";
import { generateMatricNumber } from "../matric/service";
import Remittance from "../remittance/model";
import ManualOrder from "../manual-order/model";

const stripe = new stripePackage(process.env.STRIPE_SECRET_KEY || "");

export const resolveAcademicYear = async (): Promise<string | undefined> => {
  try {
    const currentSession = await AcademicSession.findOne({ isCurrent: true }).lean();
    if (currentSession) return currentSession.name;

    const now = new Date();
    let win = await Registration.findOne({
      startDate: { $lte: now },
      endDate: { $gte: now },
    })
      .populate("sessionId");

    if (!win) {
      win = await Registration.findOne({})
        .sort({ createdAt: -1 })
        .populate("sessionId");
    }
    return win?.label;
  } catch {
    return undefined;
  }
};

// Helper for formatting currency in emails
const formatMoney = (amount: number) =>
  `$${(amount / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// 1. Create Transaction
export const createTransaction = async (data: {
  type: TransactionType;
  amount: number;
  method: PaymentMethod;
  status?: TransactionStatus;
  createdBy: string;
  center?: string;
  description?: string;
  stripeSessionId?: string;
  stripePaymentIntentId?: string;
  zelleReceiptUrl?: string;
  metadata?: Record<string, any>;
}) => {
  const academicYear = await resolveAcademicYear();
  const transaction = await Transaction.create({
    ...data,
    academicYear,
  });

  // If transaction is pending approval (e.g. Zelle), notify admins
  if (data.status === TransactionStatus.PENDING || !data.status) {
    let message = `New ${data.type} payment of ${formatMoney(data.amount)} is pending approval.`;
    await createNotification({
      roleRecipient: "admin",
      type: NotificationType.TRANSACTION_PENDING,
      transactionId: transaction._id,
      transactionType: data.type,
      message,
    });
  }

  return transaction;
};

// 2. Confirm Transaction (approving Zelle or auto-confirming Stripe webhooks)
export const confirmTransaction = async (
  transactionId: string,
  confirmedByUserId?: string
) => {
  const transaction = await Transaction.findById(transactionId);
  if (!transaction) throw new Error("Transaction not found");

  if (transaction.status === TransactionStatus.COMPLETED) {
    return transaction; // already completed
  }

  transaction.status = TransactionStatus.COMPLETED;
  if (confirmedByUserId) {
    transaction.confirmedBy = confirmedByUserId as any;
  }
  transaction.confirmedAt = new Date();
  await transaction.save();

  // Mark pending notifications for this transaction as read
  await markNotificationsByTransactionAsRead(transactionId);

  // Create notifications and take feature-specific actions based on transaction type!
  const creator = await User.findById(transaction.createdBy);

  // 2.1 Notify Creator of confirmation
  await createNotification({
    recipient: transaction.createdBy,
    type: NotificationType.TRANSACTION_CONFIRMED,
    transactionId: transaction._id,
    transactionType: transaction.type,
    message: `Your ${transaction.type} payment of ${formatMoney(transaction.amount)} has been confirmed.`,
  });

  // 2.2 Feature-Specific post-confirmation actions:
  if (transaction.type === TransactionType.REGISTRATION) {
    // Student Registration flow
    if (creator && !creator.matricNumber) {
      const matricNumber = await generateMatricNumber(
        creator.admissionYear || new Date().getFullYear(),
        creator.departmentCode || "SOD"
      );
      creator.matricNumber = matricNumber;
      creator.paymentStatus = "paid";
      await creator.save();

      // Send emails
      await mailer(
        creator.email,
        "Welcome Aboard – Your Matric Number Is Here",
        { matricNumber, user: creator.firstName + " " + creator.lastName },
        "completed_registration"
      ).catch((err) => console.error("Reg confirmation email failed", err));

      await mailer(
        creator.email,
        "Your Payment Was Successful",
        {
          name: creator.firstName + " " + creator.lastName,
          amount: (transaction.amount / 100).toFixed(2),
          ref: transaction._id.toString(),
          date: moment(transaction.createdAt).format("DD MMM, YYYY"),
        },
        "receipt"
      ).catch((err) => console.error("Reg receipt email failed", err));
    }
  } else if (transaction.type === TransactionType.REMITTANCE) {
    // Remittance flow (e.g. Zelle or Stripe remittance confirmed)
    // Update old remittance record if it exists
    let remittanceId: any = undefined;
    if (transaction.metadata) {
      if (typeof transaction.metadata.get === "function") {
        remittanceId = transaction.metadata.get("remittanceId");
      } else {
        remittanceId = (transaction.metadata as any).remittanceId;
      }
    }

    let remittanceQuery: any = {};
    if (remittanceId && mongoose.Types.ObjectId.isValid(remittanceId)) {
      remittanceQuery = { _id: new mongoose.Types.ObjectId(remittanceId) };
    } else {
      remittanceQuery = {
        $or: [
          ...(transaction.stripeSessionId ? [{ stripeSessionId: transaction.stripeSessionId }] : []),
          {
            coordinatorId: transaction.createdBy,
            amount: transaction.amount,
            status: "pending_confirmation"
          }
        ]
      };
    }

    const updatedRemittance = await Remittance.findOneAndUpdate(
      remittanceQuery,
      {
        status: "paid",
        confirmedBy: confirmedByUserId as any,
        confirmedAt: transaction.confirmedAt,
        receiptUrl: transaction.zelleReceiptUrl || transaction.stripeSessionId
      },
      { new: true }
    );
    console.log("[confirmTransaction] Remittance confirmation query:", JSON.stringify(remittanceQuery), "Result:", updatedRemittance ? "Found & Updated" : "Not Found");

  } else if (transaction.type === TransactionType.MANUAL_ORDER) {
    // Manual Order flow
    let orderId: any = undefined;
    if (transaction.metadata) {
      if (typeof transaction.metadata.get === "function") {
        orderId = transaction.metadata.get("orderId");
      } else {
        orderId = (transaction.metadata as any).orderId;
      }
    }

    let orderQuery: any = {};
    if (orderId && mongoose.Types.ObjectId.isValid(orderId)) {
      orderQuery = { _id: new mongoose.Types.ObjectId(orderId) };
    } else {
      orderQuery = {
        $or: [
          ...(transaction.stripeSessionId ? [{ stripeSessionId: transaction.stripeSessionId }] : []),
          {
            coordinatorId: transaction.createdBy,
            amount: transaction.amount,
            status: "pending_confirmation"
          }
        ]
      };
    }

    const order = await ManualOrder.findOne(orderQuery);
    console.log("[confirmTransaction] ManualOrder find query:", JSON.stringify(orderQuery), "Found:", !!order);

    if (order) {
      order.status = "paid";
      order.confirmedBy = confirmedByUserId as any;
      order.confirmedAt = transaction.confirmedAt;
      if (transaction.zelleReceiptUrl) {
        order.receiptUrl = transaction.zelleReceiptUrl;
      }
      await order.save();

      // Send confirmation email
      try {
        await mailer(
          order.coordinatorEmail,
          "Manual Books Order Confirmation",
          {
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
          "manual_order_receipt"
        );
      } catch (mailErr) {
        console.warn("Manual order confirm email failed", mailErr);
      }
    }
  }

  return transaction;
};

// 3. Reject Transaction (approving Zelle rejection)
export const rejectTransaction = async (
  transactionId: string,
  rejectionReason: string
) => {
  const transaction = await Transaction.findById(transactionId);
  if (!transaction) throw new Error("Transaction not found");

  if (transaction.status === TransactionStatus.REJECTED) {
    return transaction;
  }

  transaction.status = TransactionStatus.REJECTED;
  transaction.rejectionReason = rejectionReason || "Rejected by admin";
  await transaction.save();

  // Mark pending notifications for this transaction as read
  await markNotificationsByTransactionAsRead(transactionId);

  // 3.1 Notify Creator of rejection
  await createNotification({
    recipient: transaction.createdBy,
    type: NotificationType.TRANSACTION_REJECTED,
    transactionId: transaction._id,
    transactionType: transaction.type,
    message: `Your ${transaction.type} payment of ${formatMoney(transaction.amount)} was rejected. Reason: ${rejectionReason}`,
  });

  // 3.2 Feature-Specific post-rejection actions:
  if (transaction.type === TransactionType.REMITTANCE) {
    let remittanceId: any = undefined;
    if (transaction.metadata) {
      if (typeof transaction.metadata.get === "function") {
        remittanceId = transaction.metadata.get("remittanceId");
      } else {
        remittanceId = (transaction.metadata as any).remittanceId;
      }
    }

    let remittanceQuery: any = {};
    if (remittanceId && mongoose.Types.ObjectId.isValid(remittanceId)) {
      remittanceQuery = { _id: new mongoose.Types.ObjectId(remittanceId) };
    } else {
      remittanceQuery = {
        coordinatorId: transaction.createdBy,
        amount: transaction.amount,
        status: "pending_confirmation"
      };
    }

    const updatedRemittance = await Remittance.findOneAndUpdate(
      remittanceQuery,
      {
        status: "rejected",
        rejectedReason: rejectionReason
      },
      { new: true }
    );
    console.log("[rejectTransaction] Remittance rejection query:", JSON.stringify(remittanceQuery), "Result:", updatedRemittance ? "Found & Updated" : "Not Found");

  } else if (transaction.type === TransactionType.MANUAL_ORDER) {
    let orderId: any = undefined;
    if (transaction.metadata) {
      if (typeof transaction.metadata.get === "function") {
        orderId = transaction.metadata.get("orderId");
      } else {
        orderId = (transaction.metadata as any).orderId;
      }
    }

    let orderQuery: any = {};
    if (orderId && mongoose.Types.ObjectId.isValid(orderId)) {
      orderQuery = { _id: new mongoose.Types.ObjectId(orderId) };
    } else {
      orderQuery = {
        coordinatorId: transaction.createdBy,
        amount: transaction.amount,
        status: "pending_confirmation"
      };
    }

    const order = await ManualOrder.findOne(orderQuery);
    console.log("[rejectTransaction] ManualOrder find query:", JSON.stringify(orderQuery), "Found:", !!order);

    if (order) {
      order.status = "rejected";
      order.rejectedReason = rejectionReason;
      await order.save();
    }
  }

  return transaction;
};
