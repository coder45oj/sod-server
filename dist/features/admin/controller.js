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
exports.acceptInvite = exports.inviteCoordinator = void 0;
const response_1 = __importDefault(require("../../utilities/response"));
const service_1 = require("../token/service");
const model_1 = require("../user/model");
const mailer_1 = __importDefault(require("../../service/mailer"));
const model_2 = __importDefault(require("../center/model"));
const inviteCoordinator = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    const { email, centerId } = req.body;
    if (!email || !centerId) {
        return (0, response_1.default)(res, 400, "Email and CenterId are required");
    }
    try {
        const existing = yield model_1.User.findOne({ email });
        if (existing && existing.emailVerified) {
            return (0, response_1.default)(res, 400, "user already exists and is verified");
        }
        let invitedUser;
        if (existing) {
            existing.type = 'coordinator';
            existing.center = centerId;
            existing.status = "inactive";
            existing.deactivated = true;
            yield existing.save();
            invitedUser = existing;
        }
        else {
            invitedUser = yield model_1.User.create({
                email,
                center: centerId,
                type: 'coordinator',
                status: "inactive",
                deactivated: true
            });
        }
        const token = yield (0, service_1.createToken)(invitedUser, "acceptInvite");
        if (!token.status)
            return (0, response_1.default)(res, 400, token.message);
        yield (0, mailer_1.default)(email, "You are invited to be a coordinator", { data: `${process.env.BASEURL}/accept-invite?token=${token.data}` }, "coordinator_invite");
        (0, response_1.default)(res, 200, "Invite sent successfully");
    }
    catch (err) {
        next(err);
    }
});
exports.inviteCoordinator = inviteCoordinator;
const acceptInvite = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    const { token } = req.params;
    const { firstName, lastName, email, password } = req.body;
    try {
        const foundToken = yield (0, service_1.verifyToken)(token, email, "acceptInvite");
        if (!foundToken.data)
            return (0, response_1.default)(res, 400, foundToken.message);
        const user = yield model_1.User.findOne({ _id: foundToken.data._id });
        if (!user)
            return (0, response_1.default)(res, 400, "Invalid or expired token");
        // update center
        yield model_2.default.findOneAndUpdate({ _id: user.center }, { manager: user._id });
        user.firstName = firstName;
        user.lastName = lastName;
        user.password = password;
        user.emailVerified = true;
        user.status = "active";
        user.deactivated = false;
        yield user.save();
        (0, response_1.default)(res, 200, "Invite accepted. Account setup is complete");
    }
    catch (err) {
        next(err);
    }
});
exports.acceptInvite = acceptInvite;
