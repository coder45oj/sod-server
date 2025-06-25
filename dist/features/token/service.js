"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyToken = exports.createToken = void 0;
const randomstring_1 = __importDefault(require("randomstring"));
const model_1 = require("../user/model");
const model_2 = __importDefault(require("./model"));
const generateToken = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const options = {
            charset: "numeric",
            length: 6,
        };
        let token, checkToken;
        do {
            token = randomstring_1.default.generate(options);
            checkToken = yield model_2.default.findOne({ token });
        } while (checkToken);
        return { status: true, message: "Token Generated", data: token };
    }
    catch (error) {
        return { status: false, message: error.message, data: error };
    }
});
const createToken = (user_1, type_1, ...args_1) => __awaiter(void 0, [user_1, type_1, ...args_1], void 0, function* (user, type, hours = 1, data = {}) {
    try {
        const token = yield generateToken();
        yield model_2.default.deleteMany({ user: user._id, type });
        yield model_2.default.create({
            user,
            type,
            token: token.data,
            expiresAt: new Date().getTime() + hours * 60 * 60 * 1000,
            data,
        });
        return { status: true, message: "Token Created", data: token.data };
    }
    catch (error) {
        return { status: false, message: error.message, data: error };
    }
});
exports.createToken = createToken;
const verifyToken = (token_1, email_1, type_1, ...args_1) => __awaiter(void 0, [token_1, email_1, type_1, ...args_1], void 0, function* (token, email, type, password = null) {
    try {
        const date = new Date().getTime();
        const user = yield model_1.User.findOne({ email });
        if (!user)
            return { status: false, message: "Invalid Token", data: null };
        const foundToken = yield model_2.default.findOne({
            user: user._id,
            token,
            type,
        });
        if (!foundToken)
            return { status: false, message: "Invalid Token", data: null };
        if (date > foundToken.expiresAt.getTime())
            return { status: false, message: "Expired Token", data: null };
        yield model_2.default.deleteMany({ user: user._id, type });
        type === "verifyEmail"
            ? (user.emailVerified = true)
            : type === "resetPassword" && password !== null
                ? (user.password = password)
                : "";
        yield user.save();
        return { status: true, message: "Token Verified", data: user };
    }
    catch (error) {
        return { status: false, message: error.message, data: error };
    }
});
exports.verifyToken = verifyToken;
