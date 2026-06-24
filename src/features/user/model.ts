import mongoose, { Schema, model, Document } from "mongoose";
import bcrypt from "bcryptjs";
import { HEIGHT_VALUES, IntakeFormStatus, UserIntakeFormData } from "./intake";

interface avatarObject {
  publicId: string;
  url: string;
}

export interface UserType extends Document {
  _id: Schema.Types.ObjectId;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone: string;
  avatar: avatarObject;
  emailVerified: boolean;
  type: string;
  center: Schema.Types.ObjectId | null;
  status: string;
  loginLast: Date;
  deactivated: boolean;

  // Coordinator/Admin specific root fields
  address?: string;
  state?: string;
  birthday?: Date;
  coordinatorAssignedAt?: Date | null;
  coordinatorUnassignedAt?: Date | null;
  coordinatorUnassignedReason?: string | null;
  unassignedAt?: Date | null;

  // Student specific root fields
  departmentCode?: string;
  admissionYear?: number;
  admissionSessionId?: Schema.Types.ObjectId;
  academicYear?: string;
  matricNumber?: string;
  paymentStatus?: string;
  intakeFormStatus?: IntakeFormStatus;
  intakeFormProgress?: number;
  intakeCompletedAt?: Date | null;
  intakeFormData?: UserIntakeFormData;
}

// ─── BASE USER SCHEMA (Fields common to all users) ──────────────────────────
const baseUserSchema: Schema = new Schema(
  {
    firstName: {
      type: String,
      required: function (this: UserType) {
        return this.status === "active";
      },
    },
    lastName: {
      type: String,
      required: function (this: UserType) {
        return this.status === "active";
      },
    },
    email: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
    },
    password: {
      type: String,
      required: function (this: UserType) {
        return this.status === "active";
      },
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    type: {
      type: String,
      enum: ["admin", "user", "super", "coordinator"],
      default: "user",
      required: true,
    },
    center: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Center",
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    avatar: {
      publicId: String,
      url: String,
    },
    status: {
      type: String,
      default: "active",
      enum: ["active", "inactive", "suspended"],
    },
    loginLast: { type: Date },
    deactivated: { type: Boolean, required: true, default: false },
  },
  {
    timestamps: true,
    discriminatorKey: "type",
  },
);

baseUserSchema.pre("save", function (next) {
  if (this.isModified("password")) {
    this.password = bcrypt.hashSync(this.password, 12);
  }
  next();
});

baseUserSchema.index({ type: 1, deactivated: 1, center: 1, emailVerified: 1 });

// The Base User Model
export const User = model<UserType>("User", baseUserSchema);

// ─── STUDENT SCHEMA (Discriminator: "user") ───────────────────────────────
const studentSchema = new Schema({
  departmentCode: { type: String, default: "SOD" },
  admissionYear: Number,
  admissionSessionId: { type: Schema.Types.ObjectId, ref: "AcademicSession", index: true },
  academicYear: { type: String, index: true },
  matricNumber: { type: String, sparse: true },
  paymentStatus: {
    type: String,
    enum: ["paid", "pending", "failed"],
    default: "pending",
  },
  intakeFormStatus: {
    type: String,
    enum: ["draft", "in_progress", "completed", "submitted"],
    default: "draft",
  },
  intakeFormProgress: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  intakeCompletedAt: {
    type: Date,
    default: null,
  },
  intakeFormData: {
    personalInfo: {
      mailingCity: { type: String },
      mailingState: { type: String },
      mailingZipCode: { type: String },
      residentialAddress: { type: String },
      dateOfBirth: { type: String },
      gender: { type: String },
      maritalStatus: { type: String },
      nationality: { type: String },
      ethnicOrigin: { type: String },
      homePhone: { type: String },
      officePhone: { type: String },
      email: { type: String },
      height: { type: String, enum: [...HEIGHT_VALUES] },
      heightUnit: { type: String },
    },
    spiritualExperience: {
      bornAgain: { type: String },
      bornAgainWhen: { type: String },
      bornAgainWhere: { type: String },
      holyGhostBaptized: { type: String },
      holyGhostWhen: { type: String },
      holyGhostWhere: { type: String },
      waterImmersionBaptized: { type: String },
      waterImmersionWhen: { type: String },
      waterImmersionWhere: { type: String },
      churchName: { type: String },
      churchLocation: { type: String },
      pastorName: { type: String },
    },
    educationalExperience: {
      schoolsAttended: { type: String },
      dates: { type: String },
      qualificationsObtained: { type: String },
    },
    employmentStatus: {
      status: { type: String },
      familyAnnualIncome: { type: String },
    },
    declaration: {
      agreed: { type: Boolean, default: false },
      name: { type: String },
      address: { type: String },
      signatureDate: { type: String },
    },
  },
});

studentSchema.index(
  { matricNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { matricNumber: { $exists: true, $ne: null } },
  },
);

export const Student = User.discriminator<UserType>("user", studentSchema);

// ─── COORDINATOR SCHEMA (Discriminator: "coordinator") ────────────────────
const coordinatorSchema = new Schema({
  address: { type: String },
  state: { type: String },
  birthday: { type: Date },
  coordinatorAssignedAt: { type: Date, default: null },
  coordinatorUnassignedAt: { type: Date, default: null },
  coordinatorUnassignedReason: { type: String, default: null },
  unassignedAt: { type: Date, default: null },
});

export const Coordinator = User.discriminator<UserType>(
  "coordinator",
  coordinatorSchema,
);

// ─── ADMIN SCHEMA (Discriminators: "admin" and "super") ────────────────────
const adminSchema = new Schema({});

export const Admin = User.discriminator<UserType>("admin", adminSchema);
export const SuperAdmin = User.discriminator<UserType>("super", adminSchema);
