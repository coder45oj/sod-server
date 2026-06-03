import { body, param } from "express-validator";

export const createSubjectValidator = [
  body("name").notEmpty().withMessage("Subject name is required"),
  body("code")
    .notEmpty()
    .withMessage("Subject code is required")
    .isString()
    .withMessage("Subject code must be a string"),
  body("creditUnit")
    .isInt({ min: 1 })
    .withMessage("Credit unit must be a positive integer"),
];

export const updateSubjectValidator = [
  param("id").isMongoId().withMessage("Invalid subject ID"),
];
