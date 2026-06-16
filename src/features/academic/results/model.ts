import mongoose, { Schema, Document, Model } from "mongoose";

export enum ResultStatus {
  DRAFT = "draft",
  PUBLISHED = "published",
}

export interface YearScoreType {
  yearId: mongoose.Types.ObjectId;
  score: number;
  grade?: string;
  remark?: string;
}

export interface StudentResultType {
  studentId: mongoose.Types.ObjectId;
  centerId: mongoose.Types.ObjectId;
  sessionId: mongoose.Types.ObjectId;
  yearScores: YearScoreType[];
  draftYearScores?: YearScoreType[];
  totalScore: number;
  average: number;
  status: ResultStatus;
  publishedAt?: Date;
}

export interface StudentResultDocument extends Document, StudentResultType {}

const YearScoreSubSchema = new Schema<YearScoreType>(
  {
    yearId: { type: Schema.Types.ObjectId, ref: "AcademicYear", required: true },
    score: { type: Number, required: true, min: 0, max: 100 },
    grade: { type: String },
    remark: { type: String },
  },
  { _id: false },
);

const StudentResultSchema = new Schema<StudentResultDocument>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    centerId: { type: Schema.Types.ObjectId, ref: "Center", required: true },
    sessionId: { type: Schema.Types.ObjectId, ref: "AcademicSession", required: true },
    yearScores: { type: [YearScoreSubSchema], default: [] },
    draftYearScores: { type: [YearScoreSubSchema], default: undefined },
    totalScore: { type: Number, default: 0 },
    average: { type: Number, default: 0 },
    status: {
      type: String,
      enum: Object.values(ResultStatus),
      default: ResultStatus.DRAFT,
    },
    publishedAt: { type: Date },
  },
  { timestamps: true },
);

StudentResultSchema.index({ studentId: 1, sessionId: 1 }, { unique: true });
StudentResultSchema.index({ centerId: 1, sessionId: 1 });

const StudentResult: Model<StudentResultDocument> =
  mongoose.model<StudentResultDocument>("StudentResult", StudentResultSchema);
export default StudentResult;