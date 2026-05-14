import mongoose, { Schema, model, Document } from "mongoose";
import bcrypt from "bcryptjs";
import { IntakeFormStatus, UserIntakeFormData } from "./intake";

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
  departmentCode: string;
  admissionYear: number;
  matricNumber: string;
  paymentStatus: string;
  avatar: avatarObject;
  emailVerified: boolean;
  type: string;
  center: Schema.Types.ObjectId | null;
  address: string;
  state: string;
  age: number;
  birthday: Date;
  gender: string;
  status: string;
  loginLast: Date;
  deactivated: boolean;
  coordinatorAssignedAt?: Date | null;
  coordinatorUnassignedAt?: Date | null;
  coordinatorUnassignedReason?: string | null;
  unassignedAt?: Date | null;
  intakeFormStatus?: IntakeFormStatus;
  intakeFormProgress?: number;
  intakeCompletedAt?: Date | null;
  intakeFormData?: UserIntakeFormData;
}

const userSchema: Schema = new Schema(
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
    departmentCode: { type: String, default: "SOD" },
    admissionYear: Number,
    matricNumber: { type: String, sparse: true },
    paymentStatus: {
      type: String,
      enum: ["paid", "pending", "failed"],
      default: "pending",
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    type: {
      type: String,
      enum: ["admin", "user", "super", "coordinator"],
      default: "user",
    },
    center: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Center",
    },
    address: {
      type: String,
    },
    state: {
      type: String,
    },
    age: {
      type: Number,
      min: 0,
    },
    birthday: {
      type: Date,
    },
    gender: {
      type: String,
      enum: ["male", "female", "other"],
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
    coordinatorAssignedAt: { type: Date, default: null },
    coordinatorUnassignedAt: { type: Date, default: null },
    coordinatorUnassignedReason: { type: String, default: null },
    unassignedAt: { type: Date, default: null },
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
        height: { type: String },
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
  },

  { timestamps: true },
);

userSchema.pre("save", function (next) {
  if (this.isModified("password")) {
    this.password = bcrypt.hashSync(this.password, 12);
  }
  next();
});

userSchema.index(
  { matricNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { matricNumber: { $exists: true, $ne: null } },
  },
);

userSchema.index({ type: 1, deactivated: 1, center: 1, emailVerified: 1 });

export const User = model<UserType>("User", userSchema);
