import { Schema, model, Document } from "mongoose";

export interface ISettings extends Document {
  registrationFee: number;
  zelleEmail?: string;
  zelleName?: string;
}

const settingsSchema = new Schema<ISettings>(
  {
    registrationFee: {
      type: Number,
      required: true,
      default: 2000,
    },
    zelleEmail: {
      type: String,
    },
    zelleName: {
      type: String,
    },
  },
  { timestamps: true },
);

export const Settings = model<ISettings>("Settings", settingsSchema);
