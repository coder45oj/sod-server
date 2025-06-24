import mongoose, { Schema, Document, Model } from "mongoose";
export interface CenterType {
    name: string;
    address?: string;
    manager?: mongoose.Types.ObjectId;

}



export interface CenterDocument extends Document, CenterType { }

const CenterSchema = new Schema<CenterDocument>(
    {
        name: { type: String, required: true },
        address: { type: String },
        manager: { type: Schema.Types.ObjectId, ref: "User" },
    },
    { timestamps: true }
);

const Center: Model<CenterDocument> = mongoose.model<CenterDocument>("Center", CenterSchema);
export default Center;
