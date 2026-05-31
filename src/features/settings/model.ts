import { Schema, model, Document } from "mongoose";

export interface ISettings extends Document {
  registrationFee: number;
  manualOrderFee: number;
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
    manualOrderFee: {
      type: Number,
      required: true,
      default: 7500,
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
