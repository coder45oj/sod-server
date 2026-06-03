import { body } from "express-validator";

export const registrationWindowValidator = [
  body("startDate", "Start date is required")
    .trim()
    .notEmpty()
    .withMessage("Start date is required")
    .isISO8601()
    .withMessage("Start date must be a valid date"),

  body("endDate", "End date is required")
    .trim()
    .notEmpty()
    .withMessage("End date is required")
    .isISO8601()
    .withMessage("End date must be a valid date"),

  body("sessionId", "Session is required")
    .trim()
    .notEmpty()
    .withMessage("Session is required")
    .isMongoId()
    .withMessage("Session must be a valid ID"),
];
