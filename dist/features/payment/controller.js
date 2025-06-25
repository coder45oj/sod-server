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
var __rest = (this && this.__rest) || function (s, e) {
    var t = {};
    for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p) && e.indexOf(p) < 0)
        t[p] = s[p];
    if (s != null && typeof Object.getOwnPropertySymbols === "function")
        for (var i = 0, p = Object.getOwnPropertySymbols(s); i < p.length; i++) {
            if (e.indexOf(p[i]) < 0 && Object.prototype.propertyIsEnumerable.call(s, p[i]))
                t[p[i]] = s[p[i]];
        }
    return t;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPaymentHistory = exports.finalizeStudentRegistration = exports.userRegistrationPayment = void 0;
const stripe_1 = __importDefault(require("stripe"));
const response_1 = __importDefault(require("../../utilities/response"));
const service_1 = require("./service");
const service_2 = require("../matric/service");
const model_1 = require("../user/model");
const model_2 = __importDefault(require("./model"));
const mailer_1 = __importDefault(require("../../service/mailer"));
const moment_1 = __importDefault(require("moment"));
const pagination_1 = require("../../utilities/pagination");
const buildQueryOptions_1 = require("../../utilities/buildQueryOptions");
const stripe = new stripe_1.default(process.env.STRIPE_SECRET_KEY || "");
const userRegistrationPayment = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a._id;
    const config = {
        user: userId,
        amount: 1000,
        currency: "usd",
        successUrl: process.env.BASEURL + "?success=true",
        cancelUrl: process.env.BASEURL + "?success=false",
    };
    try {
        const session = yield (0, service_1.createPaymentIntent)(config);
        (0, response_1.default)(res, 200, "", { url: session.url });
    }
    catch (error) {
        next();
    }
});
exports.userRegistrationPayment = userRegistrationPayment;
const finalizeStudentRegistration = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const sig = req.headers["stripe-signature"];
    try {
        const event = stripe.webhooks.constructEvent(req.body, sig || "", process.env.STRIPE_WEBHOOK_SECRET || "" // Secret from Stripe dashboard
        );
        if (event.type === "checkout.session.completed") {
            const session = event.data.object;
            // Extract metadata
            const userId = (_a = session.metadata) === null || _a === void 0 ? void 0 : _a.user;
            if (!userId)
                return res.status(400).json({ message: "User ID missing in session metadata" });
            const student = yield model_1.User.findById(userId);
            if (!student)
                return res.status(404).json({ message: "Student not found" });
            // create payment receipt
            const existingPayment = yield model_2.default.findOne({ stripeSessionId: session.id });
            if (existingPayment)
                return res.status(200).json({ received: true });
            const payment = yield model_2.default.create({
                studentId: student === null || student === void 0 ? void 0 : student._id,
                stripeSessionId: session.id,
                amount: session.amount_subtotal,
                status: "paid",
                paidAt: new Date(),
            });
            if (student && !student.matricNumber) {
                const matricNumber = yield (0, service_2.generateMatricNumber)(student.admissionYear, student.departmentCode);
                student.matricNumber = matricNumber;
                student.paymentStatus = 'paid';
                yield student.save();
                // Send email with receipt and matric number (use Nodemailer or a service like SendGrid)
                yield (0, mailer_1.default)(student.email, "Welcome Aboard – Your Matric Number Is Here", { matricNumber, user: student.firstName + " " + student.lastName }, "completed_registration");
                // await sendReceipt(student.email, matricNumber, session.amount_total);
                yield (0, mailer_1.default)(student.email, "Your Payment Was Successful", { name: student.firstName + " " + student.lastName, amount: payment.amount, ref: payment._id, date: (0, moment_1.default)(payment.createdAt).format("DD MMM, YYYY") }, "receipt");
                console.log(`Matric number ${matricNumber} assigned to ${student.firstName}`);
            }
        }
    }
    catch (error) {
        next(error);
    }
});
exports.finalizeStudentRegistration = finalizeStudentRegistration;
const getPaymentHistory = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a._id;
    const _b = req.query, { page, limit, search, searchFields = '', sortBy, order } = _b, filters = __rest(_b, ["page", "limit", "search", "searchFields", "sortBy", "order"]);
    try {
        const { query, sort } = (0, buildQueryOptions_1.buildQueryOptions)(req.query, ["amount", "paidAt", "status"]);
        const result = yield (0, pagination_1.paginateQuery)(model_2.default, query, {
            page: req.query.page ? Number(req.query.page) : undefined,
            limit: req.query.limit ? Number(req.query.limit) : undefined,
            sort,
            populate: "studentId",
            lean: true
        });
        (0, response_1.default)(res, 200, "payments fetched successfully", result);
    }
    catch (err) {
        next(err);
    }
});
exports.getPaymentHistory = getPaymentHistory;
