import mongoose, { Schema, Document, Model } from "mongoose";
export interface CenterType {
  name: string;
  shortCode: string;
  province?: string;
  zone?: string;
  zoneShortCode?: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  landmark?: string;
  manager?: mongoose.Types.ObjectId | null;
}

export interface CenterDocument extends Document, CenterType {}

const CenterSchema = new Schema<CenterDocument>(
  {
    name: { type: String, required: true },
    shortCode: { type: String, required: true, trim: true, uppercase: true, match: [/^\S+$/, "Short code cannot contain spaces"] },
    province: { type: String },
    zone: { type: String },
    zoneShortCode: { type: String, trim: true, uppercase: true, match: [/^\S*$/, "Zone short code cannot contain spaces"] },
    address: { type: String },
    city: { type: String },
    state: { type: String },
    postalCode: { type: String },
    country: { type: String },
    landmark: { type: String },
    manager: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

const Center: Model<CenterDocument> = mongoose.model<CenterDocument>(
  "Center",
  CenterSchema,
);
export default Center;
