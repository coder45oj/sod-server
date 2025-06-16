// models/Center.js
import mongoose, { Document } from "mongoose";

export interface CenterType extends Document {
    _id: mongoose.Schema.Types.ObjectId;
    name: string;
    address: string,
    manager: mongoose.Schema.Types.ObjectId
}

const centerSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        unique: true,
    },
    address: String,
    manager: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User', // Assuming a User model exists
    },
}, {
    timestamps: true,
});

const Center = mongoose.model('Center', centerSchema);
export default Center
