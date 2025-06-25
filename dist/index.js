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
const dotenv_1 = require("dotenv");
(0, dotenv_1.config)();
const express_1 = __importStar(require("express"));
const cors_1 = __importDefault(require("cors"));
const routes_1 = __importDefault(require("./routes"));
const connectDB_1 = __importDefault(require("./config/connectDB"));
const error_handler_1 = __importDefault(require("./middleware/error-handler"));
const controller_1 = require("./features/payment/controller");
const app = (0, express_1.default)();
const PORT = process.env.PORT || 1800;
app.use((0, cors_1.default)());
app.post("/api/v1/webhook", express_1.default.raw({ type: "application/json" }), controller_1.finalizeStudentRegistration);
app.use((0, express_1.json)());
(0, connectDB_1.default)().catch((err) => console.log(err));
app.get("/", (req, res) => {
    return res
        .status(200)
        .json({ status: "success", message: "Welcome to SOD", data: null });
});
app.use("/api/v1", routes_1.default);
app.use(error_handler_1.default);
app.use("*", (req, res) => {
    return res.status(404).json({
        status: "success",
        message: "Requested route not found",
        data: null,
    });
});
app.listen(PORT, () => console.log(`Server running at port ${PORT}`));
