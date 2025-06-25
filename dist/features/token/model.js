"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const tokenSchema = new mongoose_1.Schema({
    token: { type: String, required: true, unique: true },
    user: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    expiresAt: { type: Date, required: true },
    data: { type: mongoose_1.Schema.Types.Mixed, required: false },
    type: {
        type: String,
        enum: ["verifyEmail", "resetPassword", "acceptInvite"],
        required: true,
    },
}, {
    timestamps: true,
});
const Token = (0, mongoose_1.model)("Token", tokenSchema);
exports.default = Token;
