import mongoose, { Model, Schema } from "mongoose";

import { Document } from "mongoose";
export interface PaymentType extends Document {
  studentId: Schema.Types.ObjectId;
  stripeSessionId: string;
  amount: number;
  currency: string;
  description: string;
  paymentType: "registration" | "manuals" | "custom";
  academicYear?: string;
  sessionId?: string;
  status: string;
  paidAt: Date;
  receiptUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    stripeSessionId: {
      type: String,
      required: true,
      unique: true,
    },
    amount: {
      type: Number,
      required: true, // in cents (e.g., 5000 = $50.00)
    },
    currency: {
      type: String,
      default: "usd",
    },
    status: {
      type: String,
      enum: ["pending", "paid", "failed"],
      default: "pending",
    },
    paidAt: {
      type: Date,
    },
    receiptUrl: {
      type: String,
    },
    description: {
      type: String,
      default: "Registration Fee",
    },
    paymentType: {
      type: String,
      enum: ["registration", "manuals", "custom"],
      default: "registration",
    },
    academicYear: { type: String, index: true },
    sessionId: { type: Schema.Types.ObjectId, ref: "AcademicSession", index: true },
  },
  { timestamps: true },
);

const Payment = mongoose.model<PaymentType>("Payment", PaymentSchema);

export default Payment;
