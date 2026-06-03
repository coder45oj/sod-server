import mongoose, { Schema, Document, Model } from "mongoose";

export enum PublicationStatus {
  PENDING = "pending",
  APPROVED = "approved",
  REJECTED = "rejected",
}

export interface ResultPublicationType {
  centerId: mongoose.Types.ObjectId;
  sessionId: mongoose.Types.ObjectId;
  termId: mongoose.Types.ObjectId;
  submittedBy: mongoose.Types.ObjectId;
  approvedBy?: mongoose.Types.ObjectId;
  status: PublicationStatus;
  reviewedAt?: Date;
  rejectionReason?: string;
}

export interface ResultPublicationDocument extends Document, ResultPublicationType {}

const ResultPublicationSchema = new Schema<ResultPublicationDocument>(
  {
    centerId: { type: Schema.Types.ObjectId, ref: "Center", required: true },
    sessionId: { type: Schema.Types.ObjectId, ref: "AcademicSession", required: true },
    termId: { type: Schema.Types.ObjectId, ref: "AcademicTerm", required: true },
    submittedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    status: {
      type: String,
      enum: Object.values(PublicationStatus),
      default: PublicationStatus.PENDING,
    },
    reviewedAt: { type: Date },
    rejectionReason: { type: String },
  },
  { timestamps: true },
);

ResultPublicationSchema.index(
  { centerId: 1, sessionId: 1, termId: 1 },
  { unique: true },
);

const ResultPublication: Model<ResultPublicationDocument> =
  mongoose.model<ResultPublicationDocument>(
    "ResultPublication",
    ResultPublicationSchema,
  );
export default ResultPublication;
