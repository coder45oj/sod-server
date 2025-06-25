"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.capitalizer = exports.idValidator = void 0;
const express_validator_1 = require("express-validator");
const idValidator = (text) => {
    const newText = text.replace(/id/i, "") + " ";
    return [
        (0, express_validator_1.check)(text, `Invalid ${text === "_id" ? "" : newText}identifier`)
            .trim()
            .isMongoId(),
    ];
};
exports.idValidator = idValidator;
const capitalizer = (text) => {
    return text[0].toUpperCase() + text.substring(1);
};
exports.capitalizer = capitalizer;
