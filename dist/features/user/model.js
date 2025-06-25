"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.User = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const userSchema = new mongoose_1.Schema({
    firstName: {
        type: String,
        required: function () {
            return this.status === 'active';
        },
    },
    lastName: {
        type: String,
        required: function () {
            return this.status === 'active';
        },
    },
    email: {
        type: String,
        required: true,
    },
    phone: {
        type: String,
    },
    password: {
        type: String,
        required: function () {
            return this.status === 'active';
        },
    },
    departmentCode: { type: String, default: "SOD" },
    admissionYear: Number,
    matricNumber: { type: String, sparse: true },
    paymentStatus: { type: String, enum: ["paid", "pending", "failed"] },
    emailVerified: {
        type: Boolean,
        default: false,
    },
    type: {
        type: String,
        enum: ["admin", "user", "super", "coordinator"],
        default: "user",
    },
    center: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'Center'
    },
    address: {
        type: String,
    },
    description: {
        type: String,
    },
    age: {
        type: Number,
        min: 0,
    },
    birthday: {
        type: Date,
    },
    gender: {
        type: String,
        enum: ["male", "female", "other"],
    },
    createdBy: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
    },
    avatar: {
        publicId: String,
        url: String,
    },
    status: {
        type: String,
        default: "active",
        enum: ["active", "inactive", "suspended"],
    },
    loginLast: { type: Date },
    deactivated: { type: Boolean, required: true, default: false },
}, { timestamps: true });
userSchema.pre("save", function (next) {
    if (this.isModified("password")) {
        this.password = bcryptjs_1.default.hashSync(this.password, 12);
    }
    next();
});
userSchema.index({ matricNumber: 1 }, {
    unique: true,
    partialFilterExpression: { matricNumber: { $exists: true, $ne: null } }
});
exports.User = (0, mongoose_1.model)("User", userSchema);
