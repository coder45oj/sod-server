import mongoose from "mongoose";
import Transaction, { ITransaction, TransactionStatus, TransactionType, PaymentMethod } from "./model";
import { createNotification, markNotificationsByTransactionAsRead } from "../notification/service";
import { NotificationType } from "../notification/model";
import { AcademicSession } from "../academic/session/model";
import { User } from "../user/model";
import mailer from "../../service/mailer";
import Center from "../center/model";
import stripePackage from "stripe";
import moment from "moment";
import { generateMatricNumber } from "../matric/service";
import Remittance from "../remittance/model";
import ManualOrder from "../manual-order/model";
import { resolveCurrentAcademicSession } from "../../utilities/academicSession";
import { titleCaseName } from "../../utilities/helpers";

const stripe = new stripePackage(process.env.STRIPE_SECRET_KEY || "");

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
  sessionId?: string;
  academicYear?: string;
}) => {
  if (!data.sessionId || !data.academicYear) {
    const resolved = await resolveCurrentAcademicSession();
    data.sessionId = data.sessionId || resolved?.sessionId;
    data.academicYear = data.academicYear || resolved?.academicYear;
  }
  const transaction = await Transaction.create({
    ...data,
  });

  // If transaction is pending approval (e.g. Zelle), notify admins
  if (data.status === TransactionStatus.PENDING || !data.status) {
    const sessionLabel = data.academicYear ? ` for ${data.academicYear} session` : "";
    let message = `New ${data.type} payment of ${formatMoney(data.amount)}${sessionLabel} is pending approval.`;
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
    message: `Your ${transaction.type} payment of ${formatMoney(transaction.amount)} was successful.`,
  });

  // 2.2 Feature-Specific post-confirmation actions:
  if (transaction.type === TransactionType.REGISTRATION) {
    // Student Registration flow
    if (creator && !creator.matricNumber) {
      let matricYear = creator.admissionYear;
      if (!matricYear && creator.admissionSessionId) {
        const session = await AcademicSession.findById(creator.admissionSessionId).lean();
        matricYear = session?.startYear;
      }
      const finalYear = matricYear || new Date().getFullYear();

      // Resolve center short codes and gender for the new matric format
      let zoneShortCode = "XX";
      let centerShortCode = "XX";
      let genderCode = "X";
      if (creator.center) {
        const center = await Center.findById(creator.center).lean();
        if (center) {
          zoneShortCode = center.zoneShortCode || "XX";
          centerShortCode = center.shortCode;
        }
      }
      const rawGender = (creator as any)?.intakeFormData?.personalInfo?.gender;
      if (rawGender === "male") genderCode = "M";
      else if (rawGender === "female") genderCode = "F";

      const matricNumber = await generateMatricNumber({
        admissionYear: finalYear,
        centerId: creator.center?.toString() || "none",
        zoneShortCode,
        centerShortCode,
        genderCode,
      });
      creator.matricNumber = matricNumber;
      creator.paymentStatus = "paid";
      await creator.save();

      // Send emails
      await mailer(
        creator.email,
        "Welcome Aboard – Your Matric Number Is Here",
        {
          matricNumber,
          firstName: titleCaseName(creator.firstName),
          user: titleCaseName(`${creator.firstName} ${creator.lastName}`),
        },
        "completed_registration"
      ).catch((err) => console.error("Reg confirmation email failed", err));

      await mailer(
        creator.email,
        "Your Payment Was Successful",
        {
          firstName: titleCaseName(creator.firstName),
          name: titleCaseName(`${creator.firstName} ${creator.lastName}`),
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
