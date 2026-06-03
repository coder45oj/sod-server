import mongoose, { Schema, Document, Model } from "mongoose";

export interface RegistrationWindowType extends Document {
  startDate: Date;
  endDate: Date;
  sessionId: mongoose.Types.ObjectId;
  label?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const registrationSchema = new Schema<RegistrationWindowType>(
  {
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: "AcademicSession",
      required: true,
      unique: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } },
);

// Virtual for label to preserve backward compatibility
registrationSchema.virtual("label").get(function (this: any) {
  if (this.sessionId && typeof this.sessionId === "object" && "name" in this.sessionId) {
    return this.sessionId.name;
  }
  const dbLabel = this._doc?.label;
  return dbLabel || "";
});

const Registration: Model<RegistrationWindowType> =
  mongoose.model<RegistrationWindowType>("Registration", registrationSchema);

export default Registration;
