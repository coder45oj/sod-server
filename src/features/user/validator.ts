import { body } from "express-validator";

export const passwordValidator = [
  body("password", "Password is required")
    .trim()
    .notEmpty()
    .isStrongPassword()
    .withMessage(
      "Password must be at least 8 characters including a lowercase letter, an uppercase letter,a special symbol and a number"
    ),
];

export const userValidator = [
  body("firstName", "Fullname is required")
    .trim()
    .notEmpty()
    .isString()
    .toLowerCase(),
  body("lastName", "Username is required")
    .trim()
    .notEmpty()
    .isString()
    .toLowerCase(),
  body("email", "Email is required")
    .trim()
    .isEmail()
    .withMessage("Email address is invalid"),
  body("phone", "Phone number is required").trim().notEmpty().isNumeric(),
  // ...passwordValidator,
];

export const createUserValidator = [
  body("firstName", "Fullname is required")
    .trim()
    .notEmpty()
    .isString()
    .toLowerCase(),
  body("lastName", "Username is required")
    .trim()
    .notEmpty()
    .isString()
    .toLowerCase(),
  body("email", "Email is required")
    .trim()
    .isEmail()
    .withMessage("Email address is invalid"),
  body("phone", "Phone number is required").trim().notEmpty().isNumeric(),
  // ...passwordValidator,
];

export const updateUserValidator = [
  body("firstName", "firstName is required").trim().notEmpty().isString().toLowerCase(),
  body("lastName", "lastName is required").trim().notEmpty().isString().toLowerCase(),
];
