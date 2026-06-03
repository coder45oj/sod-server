import mongoose, { Schema, Document, Model } from "mongoose";

export interface SubjectType {
  name: string;
  code: string;
  creditUnit: number;
  description?: string;
}

export interface SubjectDocument extends Document, SubjectType {}

const SubjectSchema = new Schema<SubjectDocument>(
  {
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true, uppercase: true },
    creditUnit: { type: Number, required: true, default: 1 },
    description: { type: String },
  },
  { timestamps: true },
);

const Subject: Model<SubjectDocument> = mongoose.model<SubjectDocument>(
  "Subject",
  SubjectSchema,
);
export default Subject;
