import mongoose, { Schema, Document, Model } from "mongoose";

export interface GradeRuleType {
  min: number;
  max: number;
  grade: string;
  remark: string;
}

export interface GradeRuleDocument extends Document, GradeRuleType {}

const GradeRuleSchema = new Schema<GradeRuleDocument>(
  {
    min: { type: Number, required: true },
    max: { type: Number, required: true },
    grade: { type: String, required: true, uppercase: true },
    remark: { type: String, required: true },
  },
  { timestamps: true },
);

const GradeRule: Model<GradeRuleDocument> = mongoose.model<GradeRuleDocument>(
  "GradeRule",
  GradeRuleSchema,
);
export default GradeRule;
