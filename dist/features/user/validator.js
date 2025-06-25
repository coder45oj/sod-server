"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateUserValidator = exports.createUserValidator = exports.userValidator = exports.passwordValidator = void 0;
const express_validator_1 = require("express-validator");
exports.passwordValidator = [
    (0, express_validator_1.body)("password", "Password is required")
        .trim()
        .notEmpty()
        .isStrongPassword()
        .withMessage("Password must be at least 8 characters including a lowercase letter, an uppercase letter,a special symbol and a number"),
];
exports.userValidator = [
    (0, express_validator_1.body)("firstName", "Fullname is required")
        .trim()
        .notEmpty()
        .isString()
        .toLowerCase(),
    (0, express_validator_1.body)("lastName", "Username is required")
        .trim()
        .notEmpty()
        .isString()
        .toLowerCase(),
    (0, express_validator_1.body)("email", "Email is required")
        .trim()
        .isEmail()
        .withMessage("Email address is invalid"),
    (0, express_validator_1.body)("phone", "Phone number is required").trim().notEmpty().isNumeric(),
    // ...passwordValidator,
];
exports.createUserValidator = [
    (0, express_validator_1.body)("firstName", "Fullname is required")
        .trim()
        .notEmpty()
        .isString()
        .toLowerCase(),
    (0, express_validator_1.body)("lastName", "Username is required")
        .trim()
        .notEmpty()
        .isString()
        .toLowerCase(),
    (0, express_validator_1.body)("email", "Email is required")
        .trim()
        .isEmail()
        .withMessage("Email address is invalid"),
    (0, express_validator_1.body)("phone", "Phone number is required").trim().notEmpty().isNumeric(),
    // ...passwordValidator,
];
exports.updateUserValidator = [
    (0, express_validator_1.body)("firstName", "firstName is required").trim().notEmpty().isString().toLowerCase(),
    (0, express_validator_1.body)("lastName", "lastName is required").trim().notEmpty().isString().toLowerCase(),
];
