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
exports.logout = exports.login = exports.changePassword = exports.resetPassword = exports.requestResendPassword = exports.verifyEmail = exports.signup = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const service_1 = require("../user/service");
const model_1 = require("../user/model");
const response_1 = __importDefault(require("../../utilities/response"));
const service_2 = require("../token/service");
const mailer_1 = __importDefault(require("../../service/mailer"));
const JWT_1 = require("../../utilities/JWT");
const signup = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const exists = yield model_1.User.findOne({
            email: req.body.email
        });
        if (exists)
            return (0, response_1.default)(res, 409, "email already exists");
        const creationResult = yield (0, service_1.createUser)(Object.assign(Object.assign({}, req.body), { center: req.body.centerId }));
        if (!creationResult.status)
            throw creationResult.data;
        const token = (0, JWT_1.signJWT)({ _id: creationResult.data._id });
        yield (0, mailer_1.default)(creationResult.data.email, "Welcome to School of Disciples – Complete Your Registration", { paymentLink: process.env.BASEURL + "/payment/" + token, user: creationResult.data.lastName + " " + creationResult.data.firstName }, "link_to_payment");
        return (0, response_1.default)(res, 201, "Thanks for signing up, a link has been sent to your mail to make payment");
    }
    catch (error) {
        next(error);
    }
});
exports.signup = signup;
const verifyEmail = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { token, email } = req.body;
        const verifyTokenResult = yield (0, service_2.verifyToken)(token, email, "verifyEmail");
        if (!verifyTokenResult.status)
            return (0, response_1.default)(res, 401, verifyTokenResult.message);
        return (0, response_1.default)(res, 200, "Your account has been activated");
    }
    catch (error) {
        next(error);
    }
});
exports.verifyEmail = verifyEmail;
const requestResendPassword = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email, type } = req.body;
        if (!type)
            return (0, response_1.default)(res, 400, "Type is required");
        const subject = type === "resetPassword" ? "Password Reset" : "Account Verification";
        const text = type === "resetPassword"
            ? "reset your password"
            : "verify your account creation";
        const user = yield model_1.User.findOne({ email });
        if (!user)
            return (0, response_1.default)(res, 404, "You have no account with us, kindly sign up");
        const tokenResult = yield (0, service_2.createToken)(user, type);
        if (!tokenResult.status)
            return (0, response_1.default)(res, 400, tokenResult.message);
        yield (0, mailer_1.default)(email, subject, tokenResult.data, "password_reset");
        return (0, response_1.default)(res, 200, "A token has been sent to your mail");
    }
    catch (error) {
        next(error);
    }
});
exports.requestResendPassword = requestResendPassword;
const resetPassword = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { token, password, email } = req.body;
        const verifyTokenResult = yield (0, service_2.verifyToken)(token, email, "resetPassword", password);
        if (!verifyTokenResult.status)
            return (0, response_1.default)(res, 401, verifyTokenResult.message);
        return (0, response_1.default)(res, 200, "Password reset successful");
    }
    catch (error) {
        next(error);
    }
});
exports.resetPassword = resetPassword;
const changePassword = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { oldPassword, password } = req.body;
        const user = yield model_1.User.findById((_a = req === null || req === void 0 ? void 0 : req.user) === null || _a === void 0 ? void 0 : _a._id);
        if (!user)
            return (0, response_1.default)(res, 404, "User does not exist");
        const isPassword = bcryptjs_1.default.compareSync(oldPassword, user.password);
        if (!isPassword)
            return (0, response_1.default)(res, 401, "Invalid Password");
        user.password = password;
        yield user.save();
        return (0, response_1.default)(res, 200, "Password reset successful");
    }
    catch (error) {
        next(error);
    }
});
exports.changePassword = changePassword;
const login = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email, password } = req.body;
        const user = yield model_1.User.findOne({ email });
        if (!user)
            return (0, response_1.default)(res, 401, "The email address is not valid", null);
        const passwordMatches = yield bcryptjs_1.default.compare(password, user.password);
        if (!passwordMatches)
            return (0, response_1.default)(res, 401, "Invalid Password");
        if (!user.emailVerified)
            return (0, response_1.default)(res, 402, "Your account has not been activated, Kindly verify your mail to activate your account");
        if (user.deactivated)
            return (0, response_1.default)(res, 403, "Your account has been deactivated, kindly contact the customer care to reactivate your account");
        if (user.type === "user")
            return (0, response_1.default)(res, 400, "Invalid user account");
        const token = (0, JWT_1.signJWT)({ _id: user._id });
        yield model_1.User.findByIdAndUpdate(user._id, { status: "active" });
        // Re-fetch user data without password
        const sanitizedUser = yield model_1.User.findById(user._id).select("-password");
        return (0, response_1.default)(res, 200, `Welcome ${sanitizedUser === null || sanitizedUser === void 0 ? void 0 : sanitizedUser.firstName}`, { token, user: sanitizedUser });
    }
    catch (error) {
        next(error);
    }
});
exports.login = login;
const logout = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        yield model_1.User.findByIdAndUpdate((_a = req.user) === null || _a === void 0 ? void 0 : _a._id, {
            status: "inactive",
            loginLast: new Date(),
        });
        return (0, response_1.default)(res, 200, "Successfully logged out");
    }
    catch (error) {
        next(error);
    }
});
exports.logout = logout;
