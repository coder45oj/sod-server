import { body, param } from "express-validator";
import { isReasonableYear, isReasonableSessionRange } from "../../../utilities/dateValidation";

export const createSessionValidator = [
  body("name").notEmpty().withMessage("Session name is required"),
  body("startYear")
    .isInt({ min: 1900 })
    .custom((value) => {
      if (!isReasonableYear(value)) throw new Error("Start year is too far in the future");
      return true;
    }),
  body("endYear")
    .isInt({ min: 1900 })
    .custom((value, { req }) => {
      if (!isReasonableYear(value)) throw new Error("End year is too far in the future");
      if (!isReasonableSessionRange(Number(req.body.startYear), value))
        throw new Error("End year must be after start year and within a reasonable range");
      return true;
    }),
];

export const updateSessionValidator = [
  param("id").isMongoId().withMessage("Invalid session ID"),
  body("startYear")
    .optional()
    .isInt({ min: 1900 })
    .custom((value) => {
      if (!isReasonableYear(value)) throw new Error("Start year is too far in the future");
      return true;
    }),
  body("endYear")
    .optional()
    .isInt({ min: 1900 })
    .custom((value, { req }) => {
      if (!isReasonableYear(value)) throw new Error("End year is too far in the future");
      const startYear = req.body.startYear;
      if (startYear !== undefined && !isReasonableSessionRange(Number(startYear), value))
        throw new Error("End year must be after start year and within a reasonable range");
      return true;
    }),
];

export const createYearValidator = [
  body("sessionId").isMongoId().withMessage("Valid session ID is required"),
  body("name").notEmpty().withMessage("Year name is required"),
  body("number").isInt({ min: 1, max: 10 }).withMessage("Year number must be between 1 and 10"),
];

export const updateYearValidator = [
  param("id").isMongoId().withMessage("Invalid year ID"),
];