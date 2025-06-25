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
exports.deleteCenter = exports.updateCenter = exports.createCenter = exports.getCenterById = exports.getAllCenters = void 0;
const buildQueryOptions_1 = require("../../utilities/buildQueryOptions");
const pagination_1 = require("../../utilities/pagination");
const response_1 = __importDefault(require("../../utilities/response"));
const model_1 = __importDefault(require("./model"));
const getAllCenters = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    const _a = req.query, { page, limit, search, searchFields = '', sortBy, order } = _a, filters = __rest(_a, ["page", "limit", "search", "searchFields", "sortBy", "order"]);
    try {
        const { query, sort } = (0, buildQueryOptions_1.buildQueryOptions)(req.query, ["name", "manager", "address"]);
        const result = yield (0, pagination_1.paginateQuery)(model_1.default, query, {
            page: req.query.page ? Number(req.query.page) : undefined,
            limit: req.query.limit ? Number(req.query.limit) : undefined,
            sort,
            populate: "manager",
            lean: true
        });
        (0, response_1.default)(res, 200, "centers fetched successfully", result);
    }
    catch (err) {
        next(err);
    }
});
exports.getAllCenters = getAllCenters;
const getCenterById = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const center = yield model_1.default.findById(req.params.id).populate('manager').lean();
        if (!center)
            return (0, response_1.default)(res, 404, 'center not found');
        (0, response_1.default)(res, 200, 'center fetched successfully', center);
    }
    catch (err) {
        next(err);
    }
});
exports.getCenterById = getCenterById;
const createCenter = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    const { name, address, manager } = req.body;
    try {
        const newCenter = yield model_1.default.create({ name, address, manager });
        (0, response_1.default)(res, 201, 'center created', newCenter);
    }
    catch (err) {
        next(err);
    }
});
exports.createCenter = createCenter;
const updateCenter = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    const { name, address } = req.body;
    try {
        const updated = yield model_1.default.findByIdAndUpdate(req.params.id, { name, address }, { new: true });
        if (!updated)
            return (0, response_1.default)(res, 404, 'center not found');
        (0, response_1.default)(res, 200, 'center updated successfully', updated);
    }
    catch (err) {
        next(err);
    }
});
exports.updateCenter = updateCenter;
const deleteCenter = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const deleted = yield model_1.default.findByIdAndDelete(req.params.id);
        if (!deleted)
            return (0, response_1.default)(res, 404, 'center not found');
        (0, response_1.default)(res, 200, 'center deleted');
    }
    catch (err) {
        next(err);
    }
});
exports.deleteCenter = deleteCenter;
