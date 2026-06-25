import mongoose, { Schema, Document, Model } from "mongoose";
export interface CenterType {
  name: string;
  shortCode: string;
  region: string;
  province: string;
  zone: string;
  zoneShortCode: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  landmark: string;
  manager?: mongoose.Types.ObjectId | null;
}

export interface CenterDocument extends Document, CenterType {}

const CenterSchema = new Schema<CenterDocument>(
  {
    name: { type: String, required: true },
    shortCode: { type: String, required: true, trim: true, uppercase: true, match: [/^\S+$/, "Short code cannot contain spaces"] },
    region: { type: String, required: true },
    province: { type: String, required: true },
    zone: { type: String, required: true },
    zoneShortCode: { type: String, required: true, trim: true, uppercase: true, match: [/^\S*$/, "Zone short code cannot contain spaces"] },
    address: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, required: true },
    landmark: { type: String, required: true },
    manager: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

const Center: Model<CenterDocument> = mongoose.model<CenterDocument>(
  "Center",
  CenterSchema,
);
export default Center;
