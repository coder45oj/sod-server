import mongoose, { Schema, Document, Model } from "mongoose";

export interface RegistrationWindowType extends Document {
  startDate: Date;
  endDate: Date;
  label: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const registrationSchema = new Schema(
  {
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    label: {
      type: String,
      required: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

const Registration: Model<RegistrationWindowType> =
  mongoose.model<RegistrationWindowType>("Registration", registrationSchema);

export default Registration;
