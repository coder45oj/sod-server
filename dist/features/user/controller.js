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
exports.deactivateAccount = exports.uploadProfilePicture = exports.deleteProfile = exports.updateProfile = exports.fetchAllUsers = exports.fetchUser = exports.getUserById = void 0;
const model_1 = require("./model");
const response_1 = __importDefault(require("../../utilities/response"));
const file_handler_1 = require("../../middleware/file-handler");
const buildQueryOptions_1 = require("../../utilities/buildQueryOptions");
const pagination_1 = require("../../utilities/pagination");
const getUserById = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = yield model_1.User.findById(req.params._id).populate("center").lean();
        if (!user)
            return (0, response_1.default)(res, 404, "User does not exist");
        return (0, response_1.default)(res, 200, "User details", user);
    }
    catch (error) {
        next(error);
    }
});
exports.getUserById = getUserById;
const fetchUser = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const user = yield model_1.User.findById((_a = req.user) === null || _a === void 0 ? void 0 : _a._id).populate("center", 'name');
        if (!user)
            return (0, response_1.default)(res, 404, "User does not exist");
        return (0, response_1.default)(res, 200, "User details", user);
    }
    catch (error) {
        next(error);
    }
});
exports.fetchUser = fetchUser;
const fetchAllUsers = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    const _a = req.query, { page, limit, search, searchFields = '', sortBy, order } = _a, filters = __rest(_a, ["page", "limit", "search", "searchFields", "sortBy", "order"]);
    try {
        const { query, sort } = (0, buildQueryOptions_1.buildQueryOptions)(req.query, ["firstName", "lastName", "address", "center", "type"]);
        const result = yield (0, pagination_1.paginateQuery)(model_1.User, query, {
            page: req.query.page ? Number(req.query.page) : undefined,
            limit: req.query.limit ? Number(req.query.limit) : undefined,
            sort,
            lean: true,
            populate: 'center',
        });
        return (0, response_1.default)(res, 200, "users fetched successfully", result);
    }
    catch (error) {
        next(error);
    }
});
exports.fetchAllUsers = fetchAllUsers;
const updateProfile = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const { user, body } = req;
        const query = { _id: user === null || user === void 0 ? void 0 : user._id };
        if (id)
            query._id = id;
        const updatedUser = yield model_1.User.findOneAndUpdate({ _id: id }, Object.assign({}, body), {
            new: true,
        }).lean();
        if (!updatedUser)
            return (0, response_1.default)(res, 404, "User does not exist");
        return (0, response_1.default)(res, 200, "Profile updated", updatedUser);
    }
    catch (error) {
        next(error);
    }
});
exports.updateProfile = updateProfile;
const deleteProfile = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const updatedUser = yield model_1.User.findOneAndDelete({ _id: id });
        if (!updatedUser)
            return (0, response_1.default)(res, 404, "User does not exist");
        return (0, response_1.default)(res, 200, "User deleted");
    }
    catch (error) {
        next(error);
    }
});
exports.deleteProfile = deleteProfile;
const uploadProfilePicture = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const { file } = req;
        if (!file)
            return (0, response_1.default)(res, 404, "Image was not uploaded");
        if (!file.mimetype.includes("image"))
            return (0, response_1.default)(res, 400, "You are expected to upload an image");
        const user = yield model_1.User.findById((_a = req === null || req === void 0 ? void 0 : req.user) === null || _a === void 0 ? void 0 : _a._id);
        if (!user)
            return (0, response_1.default)(res, 404, "User does not exist");
        if ((_b = user === null || user === void 0 ? void 0 : user.avatar) === null || _b === void 0 ? void 0 : _b.publicId)
            yield (0, file_handler_1.deleteFile)(user.avatar.publicId, "image");
        const { status, data, message } = yield (0, file_handler_1.fileUploader)(file.path);
        if (!status)
            return (0, response_1.default)(res, 400, message);
        user.avatar = { publicId: data.public_id, url: data.url };
        yield user.save();
        return (0, response_1.default)(res, 200, "Profile picture uploaded");
    }
    catch (error) {
        next(error);
    }
});
exports.uploadProfilePicture = uploadProfilePicture;
const deactivateAccount = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const user = yield model_1.User.findOneAndUpdate({ _id: (_a = req.user) === null || _a === void 0 ? void 0 : _a._id }, { deactivated: true }, {
            new: true,
        });
        if (!user)
            return (0, response_1.default)(res, 404, "User does not exist");
        return (0, response_1.default)(res, 200, "Your account has been deactivated, kindly contact the customer care to reactivate your account");
    }
    catch (error) {
        next(error);
    }
});
exports.deactivateAccount = deactivateAccount;
