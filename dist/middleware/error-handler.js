"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const response_1 = __importDefault(require("../utilities/response"));
exports.default = (error, req, res, next) => {
    var _a;
    let message;
    if (error instanceof mongoose_1.Error.ValidationError) {
        const keys = Object.keys(error.errors);
        const firstKey = keys[0];
        message = ((_a = error.errors[firstKey]) === null || _a === void 0 ? void 0 : _a.message) || "Validation Error";
    }
    else if (error instanceof mongoose_1.Error.CastError) {
        message = "Invalid ID";
    }
    else if (error.code === 11000)
        message = error.message || "Email is not available";
    else {
        message = error.message || "Internal Server Error";
    }
    return (0, response_1.default)(res, error.code || 400, message);
};
