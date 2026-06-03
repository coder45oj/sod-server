import mongoose, { Schema, Document, Model } from "mongoose";

export enum CorrectionStatus {
  PENDING = "pending",
  APPROVED = "approved",
  REJECTED = "rejected",
}

export interface ResultCorrectionType {
  resultId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId;
  requestedScore: number;
  currentScore: number;
  reason: string;
  status: CorrectionStatus;
  resolvedBy?: mongoose.Types.ObjectId;
  resolvedAt?: Date;
  rejectionReason?: string;
}

export interface ResultCorrectionDocument extends Document, ResultCorrectionType {}

const ResultCorrectionSchema = new Schema<ResultCorrectionDocument>(
  {
    resultId: { type: Schema.Types.ObjectId, ref: "StudentResult", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    requestedScore: { type: Number, required: true, min: 0, max: 100 },
    currentScore: { type: Number, required: true },
    reason: { type: String, required: true },
    status: {
      type: String,
      enum: Object.values(CorrectionStatus),
      default: CorrectionStatus.PENDING,
    },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    resolvedAt: { type: Date },
    rejectionReason: { type: String },
  },
  { timestamps: true },
);

const ResultCorrection: Model<ResultCorrectionDocument> =
  mongoose.model<ResultCorrectionDocument>(
    "ResultCorrection",
    ResultCorrectionSchema,
  );
export default ResultCorrection;
