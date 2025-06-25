"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const route_1 = __importDefault(require("./features/auth/route"));
const route_2 = __importDefault(require("./features/user/route"));
const route_3 = __importDefault(require("./features/payment/route"));
// import centerRouter from "./features/center/route";
// import adminRouter from "./features/admin/route";
const router = (0, express_1.Router)();
router.use("/auth", route_1.default);
router.use("/user", route_2.default);
router.use("/payment", route_3.default);
// router.use("/center", centerRouter);
// router.use("/admin", adminRouter);
exports.default = router;
