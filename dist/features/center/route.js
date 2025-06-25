"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const controller_1 = require("./controller");
const authenticator_1 = __importDefault(require("../../middleware/authenticator"));
const validateAdmin_1 = __importDefault(require("../../middleware/validateAdmin"));
const router = express_1.default.Router();
router.route("/").get(controller_1.getAllCenters).post(authenticator_1.default, validateAdmin_1.default, controller_1.createCenter);
router.route("/:id")
    .get(authenticator_1.default, validateAdmin_1.default, controller_1.getCenterById)
    .patch(authenticator_1.default, validateAdmin_1.default, controller_1.updateCenter)
    .delete(authenticator_1.default, validateAdmin_1.default, controller_1.deleteCenter);
exports.default = router;
