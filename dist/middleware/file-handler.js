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
exports.deleteFile = exports.uploadFile = exports.fileUploader = exports.parser = void 0;
const cloudinary_1 = __importDefault(require("cloudinary"));
const multer_1 = __importDefault(require("multer"));
const { config, uploader } = cloudinary_1.default.v2;
config({
    cloud_name: process.env.CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});
exports.parser = (0, multer_1.default)({ storage: multer_1.default.diskStorage({}) });
//add size validator
const fileUploader = (path) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield uploader.upload(path, {
            resource_type: "auto",
        });
        return { status: true, message: "Uploaded", data };
    }
    catch (error) {
        return { status: false, message: error.message, data: error };
    }
});
exports.fileUploader = fileUploader;
const uploadFile = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const _a = req.body, { documentFiles } = _a, otherItems = __rest(_a, ["documentFiles"]);
        const uploadedFiles = [];
        if (documentFiles.length > 0) {
            for (let { path, fieldname } of documentFiles) {
                const { status, data } = yield (0, exports.fileUploader)(path);
                if (!status)
                    continue;
                uploadedFiles.push({
                    name: fieldname,
                    publicId: data === null || data === void 0 ? void 0 : data.public_id,
                    url: data === null || data === void 0 ? void 0 : data.url,
                    fileType: (data === null || data === void 0 ? void 0 : data.resource_type) === "raw" ? "document" : data === null || data === void 0 ? void 0 : data.resource_type,
                });
            }
            req.body = Object.assign(Object.assign({}, otherItems), { uploadedFiles });
        }
        next();
    }
    catch (error) {
        next(error);
    }
});
exports.uploadFile = uploadFile;
const deleteFile = (publicId, fileType) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        yield uploader.destroy(publicId, {
            resource_type: fileType === "document" ? "raw" : fileType,
        });
        return { status: true, message: "File deleted", data: null };
    }
    catch (error) {
        return { status: false, message: error.message, data: null };
    }
});
exports.deleteFile = deleteFile;
