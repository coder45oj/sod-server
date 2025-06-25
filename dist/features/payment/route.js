"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const authenticator_1 = __importDefault(require("../../middleware/authenticator"));
const controller_1 = require("./controller");
const router = (0, express_1.Router)();
router.route('/').get(authenticator_1.default, controller_1.getPaymentHistory);
router.route("/registration-fee").get(authenticator_1.default, controller_1.userRegistrationPayment);
exports.default = router;
