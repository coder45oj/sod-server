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
const model_1 = require("../features/user/model");
const JWT_1 = require("../utilities/JWT");
const response_1 = __importDefault(require("../utilities/response"));
exports.default = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        if (req.headers && ((_a = req.headers) === null || _a === void 0 ? void 0 : _a.authorization)) {
            const token = req.headers.authorization.split(" ");
            if (token.length !== 2 || token[0] !== "Bearer")
                return (0, response_1.default)(res, 401, "Action cannot be completed");
            const decoded = (0, JWT_1.decodeJWT)(token[1]);
            if (!decoded._id)
                return (0, response_1.default)(res, 401, "Invalid token");
            const user = yield model_1.User.findById(decoded._id);
            if (!user)
                return (0, response_1.default)(res, 401, "Invalid token");
            req.user = user;
            next();
        }
        else {
            return (0, response_1.default)(res, 401, "Authorization header is missing");
        }
    }
    catch (error) {
        next(error);
    }
});
