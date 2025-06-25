"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const matricCounterSchema = new mongoose_1.default.Schema({
    _id: { type: String }, // format: "2025_CSE"
    year: { type: Number, required: true },
    departmentCode: { type: String, required: true },
    lastSerial: { type: Number, required: true, default: 0 }
});
const MatricCounter = mongoose_1.default.model("Matriccounter", matricCounterSchema);
exports.default = MatricCounter;
