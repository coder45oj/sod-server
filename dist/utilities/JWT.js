"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.decodeJWT = exports.signJWT = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const { JWT_SECRET, TOKEN_EXPIRY } = process.env;
if (!JWT_SECRET) {
    throw new Error("JWT_SECRET is not defined in environment variables.");
}
if (!TOKEN_EXPIRY) {
    throw new Error("TOKEN_EXPIRY is not defined in environment variables.");
}
const signJWT = (payload) => {
    const token = jsonwebtoken_1.default.sign(payload, JWT_SECRET, {
        expiresIn: '25h', // Ensure TOKEN_EXPIRY is a number
    });
    return token;
};
exports.signJWT = signJWT;
const decodeJWT = (token) => {
    const decoded = jsonwebtoken_1.default.verify(token, String(JWT_SECRET));
    return decoded;
};
exports.decodeJWT = decodeJWT;
