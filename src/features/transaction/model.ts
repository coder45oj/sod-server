import mongoose, { Schema, Document, model } from "mongoose";

export enum TransactionType {
  REGISTRATION = "registration",
  REMITTANCE = "remittance",
  MANUAL_ORDER = "manual_order",
}

export enum PaymentMethod {
  STRIPE = "stripe",
  ZELLE = "zelle",
}

export enum TransactionStatus {
  PENDING = "pending",
  COMPLETED = "completed",
  REJECTED = "rejected",
}

export interface ITransaction extends Document {
  type: TransactionType;
  amount: number; // in cents
  method: PaymentMethod;
  status: TransactionStatus;
  createdBy: Schema.Types.ObjectId;
  center?: Schema.Types.ObjectId;
  description?: string;
  stripeSessionId?: string;
  stripePaymentIntentId?: string;
  zelleReceiptUrl?: string;
  confirmedBy?: Schema.Types.ObjectId;
  confirmedAt?: Date;
  rejectionReason?: string;
  metadata?: Record<string, any>;
  academicYear?: string;
  sessionId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const TransactionSchema = new Schema<ITransaction>(
  {
    type: {
      type: String,
      enum: Object.values(TransactionType),
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    method: {
      type: String,
      enum: Object.values(PaymentMethod),
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(TransactionStatus),
      default: TransactionStatus.PENDING,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    center: {
      type: Schema.Types.ObjectId,
      ref: "Center",
    },
    description: {
      type: String,
    },
    stripeSessionId: {
      type: String,
      index: true,
    },
    stripePaymentIntentId: {
      type: String,
      index: true,
    },
    zelleReceiptUrl: {
      type: String,
    },
    confirmedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    confirmedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
    },
    metadata: {
      type: Schema.Types.Map,
      of: Schema.Types.Mixed,
      default: {},
    },
    academicYear: {
      type: String,
      index: true,
    },
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: "AcademicSession",
      index: true,
    },
  },
  { timestamps: true }
);

TransactionSchema.index({ createdBy: 1, status: 1 });
TransactionSchema.index({ type: 1, status: 1 });

const Transaction = model<ITransaction>("Transaction", TransactionSchema);
export default Transaction;
