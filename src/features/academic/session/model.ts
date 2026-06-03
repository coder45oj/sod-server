import mongoose, { Schema, Document, Model } from "mongoose";

export interface AcademicSessionType {
  name: string;
  startYear: number;
  endYear: number;
  isCurrent: boolean;
}

export interface AcademicSessionDocument extends Document, AcademicSessionType {}

const AcademicSessionSchema = new Schema<AcademicSessionDocument>(
  {
    name: { type: String, required: true },
    startYear: { type: Number, required: true },
    endYear: { type: Number, required: true },
    isCurrent: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const AcademicSession: Model<AcademicSessionDocument> =
  mongoose.model<AcademicSessionDocument>("AcademicSession", AcademicSessionSchema);

export interface AcademicTermType {
  sessionId: mongoose.Types.ObjectId;
  name: string;
  isCurrent: boolean;
}

export interface AcademicTermDocument extends Document, AcademicTermType {}

const AcademicTermSchema = new Schema<AcademicTermDocument>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: "AcademicSession", required: true },
    name: { type: String, required: true },
    isCurrent: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const AcademicTerm: Model<AcademicTermDocument> =
  mongoose.model<AcademicTermDocument>("AcademicTerm", AcademicTermSchema);
