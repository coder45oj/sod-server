import mongoose, { Schema, Document, Model } from "mongoose";

export enum ResultStatus {
  DRAFT = "draft",
  SUBMITTED = "submitted",
  PUBLISHED = "published",
  LOCKED = "locked",
}

export interface SubjectResultType {
  subjectId: mongoose.Types.ObjectId;
  score: number;
  grade: string;
  remark: string;
}

export interface StudentResultType {
  studentId: mongoose.Types.ObjectId;
  centerId: mongoose.Types.ObjectId;
  sessionId: mongoose.Types.ObjectId;
  termId: mongoose.Types.ObjectId;
  subjects: SubjectResultType[];
  totalScore: number;
  average: number;
  status: ResultStatus;
  submittedAt?: Date;
  publishedAt?: Date;
  lockedAt?: Date;
}

export interface StudentResultDocument extends Document, StudentResultType {}

const SubjectResultSubSchema = new Schema<SubjectResultType>(
  {
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    score: { type: Number, required: true, min: 0, max: 100 },
    grade: { type: String, required: true },
    remark: { type: String, required: true },
  },
  { _id: false },
);

const StudentResultSchema = new Schema<StudentResultDocument>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    centerId: { type: Schema.Types.ObjectId, ref: "Center", required: true },
    sessionId: { type: Schema.Types.ObjectId, ref: "AcademicSession", required: true },
    termId: { type: Schema.Types.ObjectId, ref: "AcademicTerm", required: true },
    subjects: { type: [SubjectResultSubSchema], default: [] },
    totalScore: { type: Number, default: 0 },
    average: { type: Number, default: 0 },
    status: {
      type: String,
      enum: Object.values(ResultStatus),
      default: ResultStatus.DRAFT,
    },
    submittedAt: { type: Date },
    publishedAt: { type: Date },
    lockedAt: { type: Date },
  },
  { timestamps: true },
);

StudentResultSchema.index({ studentId: 1, sessionId: 1, termId: 1 }, { unique: true });
StudentResultSchema.index({ centerId: 1, sessionId: 1, termId: 1 });

const StudentResult: Model<StudentResultDocument> =
  mongoose.model<StudentResultDocument>("StudentResult", StudentResultSchema);
export default StudentResult;
