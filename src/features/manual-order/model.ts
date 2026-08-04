import mongoose, { Schema, Document } from "mongoose";

export type ManualOrderStatus =
  | "pending_payment"
  | "pending_confirmation"
  | "paid"
  | "rejected"
  | "processing"
  | "completed";

export type ManualOrderPaymentMethod = "stripe" | "zelle";

export interface ManualOrderType extends Document {
  coordinatorId: Schema.Types.ObjectId;
  coordinatorEmail: string;
  coordinatorName: string;
  centerId: Schema.Types.ObjectId;
  centerName: string;
  zone: string;
  phone: string;
  zonalRegionalCoordinatorName: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  mailingAddress: string;
  concerns?: string;
  paymentMethod: ManualOrderPaymentMethod;
  status: ManualOrderStatus;
  stripeSessionId?: string;
  receiptUrl?: string;
  confirmedBy?: Schema.Types.ObjectId;
  confirmedAt?: Date;
  notifiedAt?: Date;
  rejectedReason?: string;
  academicYear?: string;
  sessionId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ManualOrderSchema = new Schema<ManualOrderType>(
  {
    coordinatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    coordinatorEmail: {
      type: String,
      required: true,
    },
    coordinatorName: {
      type: String,
      required: true,
    },
    centerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Center",
      required: true,
    },
    centerName: {
      type: String,
      required: true,
    },
    zone: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
      required: true,
    },
    zonalRegionalCoordinatorName: {
      type: String,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unitPrice: {
      type: Number,
      required: true,
      default: 7500,
    },
    amount: {
      type: Number,
      required: true,
    },
    mailingAddress: {
      type: String,
      required: true,
    },
    concerns: {
      type: String,
    },
    paymentMethod: {
      type: String,
      enum: ["stripe", "zelle"],
      required: true,
    },
    status: {
      type: String,
      enum: [
        "pending_payment",
        "pending_confirmation",
        "paid",
        "rejected",
        "processing",
        "completed",
      ],
      default: "pending_payment",
    },
    stripeSessionId: {
      type: String,
      unique: true,
      sparse: true,
    },
    receiptUrl: {
      type: String,
    },
    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    confirmedAt: {
      type: Date,
    },
    // Set once the order has been announced (coordinator receipt + admin email
    // + dashboard notification). Tracked separately from `status` so a retried
    // Stripe webhook can still finish announcing an order that was already
    // marked paid by an earlier attempt that failed part-way through.
    notifiedAt: {
      type: Date,
    },
    rejectedReason: {
      type: String,
    },
    academicYear: {
      type: String,
      index: true,
    },
    sessionId: { type: Schema.Types.ObjectId, ref: "AcademicSession", index: true },
  },
  { timestamps: true },
);

ManualOrderSchema.index({ coordinatorId: 1, status: 1 });
ManualOrderSchema.index({ centerId: 1, createdAt: -1 });

const ManualOrder = mongoose.model<ManualOrderType>(
  "ManualOrder",
  ManualOrderSchema,
);

export default ManualOrder;
