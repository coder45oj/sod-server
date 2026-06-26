import mongoose, { Schema, Document, Model } from "mongoose";

export interface AcademicSessionType {
  name: string;
  startYear: number;
  endYear: number;
  isCurrent: boolean;
  activatedAt?: Date;
}

export interface AcademicSessionDocument extends Document, AcademicSessionType {}

const AcademicSessionSchema = new Schema<AcademicSessionDocument>(
  {
    name: { type: String, required: true, unique: true },
    startYear: { type: Number, required: true },
    endYear: { type: Number, required: true },
    isCurrent: { type: Boolean, default: false },
    activatedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const AcademicSession: Model<AcademicSessionDocument> =
  mongoose.model<AcademicSessionDocument>("AcademicSession", AcademicSessionSchema);

export interface AcademicYearType {
  sessionId: mongoose.Types.ObjectId;
  name: string;
  number: number;
  isCurrent: boolean;
}

export interface AcademicYearDocument extends Document, AcademicYearType {}

const AcademicYearSchema = new Schema<AcademicYearDocument>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: "AcademicSession", required: true },
    name: { type: String, required: true },
    number: { type: Number, required: true },
    isCurrent: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const AcademicYear: Model<AcademicYearDocument> =
  mongoose.model<AcademicYearDocument>("AcademicYear", AcademicYearSchema);
