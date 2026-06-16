import mongoose, { Schema, Document } from "mongoose";

export interface RemittanceType extends Document {
  coordinatorId: Schema.Types.ObjectId;
  centerId: Schema.Types.ObjectId;
  amount: number;
  method: "stripe" | "zelle";
  status: "pending_confirmation" | "paid" | "rejected";
  stripeSessionId?: string;
  description?: string;
  confirmedBy?: Schema.Types.ObjectId;
  confirmedAt?: Date;
  rejectedReason?: string;
  receiptUrl?: string;
  receiptImageUrl?: string;
  academicYear?: string;
  sessionId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const RemittanceSchema = new Schema<RemittanceType>(
  {
    coordinatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    centerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Center",
      required: true,
    },
    amount: {
      type: Number,
      required: true, // in cents (e.g., 5000 = $50.00)
    },
    method: {
      type: String,
      enum: ["stripe", "zelle"],
      required: true,
    },
    status: {
      type: String,
      enum: ["pending_confirmation", "paid", "rejected"],
      default: "pending_confirmation",
    },
    stripeSessionId: {
      type: String,
    },
    description: {
      type: String,
      default: "School fees remittance",
    },
    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    confirmedAt: {
      type: Date,
    },
    rejectedReason: {
      type: String,
    },
    receiptUrl: {
      type: String,
    },
    receiptImageUrl: {
      type: String,
    },
    academicYear: { type: String, index: true },
    sessionId: { type: Schema.Types.ObjectId, ref: "AcademicSession", index: true },
  },
  { timestamps: true },
);

RemittanceSchema.index({ coordinatorId: 1, status: 1 });
RemittanceSchema.index({ status: 1 });

const Remittance = mongoose.model<RemittanceType>(
  "Remittance",
  RemittanceSchema,
);

export default Remittance;
