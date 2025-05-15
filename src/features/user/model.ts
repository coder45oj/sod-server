import { Schema, model, Document } from "mongoose";
import bcrypt from "bcryptjs";

interface avatarObject {
  publicId: string;
  url: String;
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
  paymentStatus: string
  avatar: avatarObject;
  emailVerified: boolean;
  type: string;
  address: string;
  description: string;
  age: string;
  birthday: Date;
  gender: string;
  status: string;
  loginLast: Date;
  deactivated: boolean;
  admin: boolean;
}

const userSchema: Schema = new Schema(
  {
    firstName: {
      type: String,
      required: true,
    },
    lastName: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
      required: true
    },

    departmentCode: { type: String, default: "SOD" },
    admissionYear: Number,
    matricNumber: { type: String, unique: true },
    paymentStatus: { type: String, enum: ["paid", "pending", "failed"] },
    // password: {
    //   type: String,
    //   required: true,
    //   select: false,
    // },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    type: {
      type: String,
      enum: ["admin", "user", "super"],
      default: "user",
    },
    address: {
      type: String,
    },
    description: {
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
  },
  { timestamps: true }
);

userSchema.pre("save", function (next) {
  if (this.isModified("password")) {
    this.password = bcrypt.hashSync(this.password, 12);
  }
  next();
});

export const User = model<UserType>("User", userSchema);
