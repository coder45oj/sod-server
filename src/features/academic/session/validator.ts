import { body, param } from "express-validator";

export const createSessionValidator = [
  body("name").notEmpty().withMessage("Session name is required"),
  body("startYear").isInt({ min: 1900 }).withMessage("Valid start year is required"),
  body("endYear").isInt({ min: 1900 }).withMessage("Valid end year is required"),
];

export const updateSessionValidator = [
  param("id").isMongoId().withMessage("Invalid session ID"),
];

export const createTermValidator = [
  body("sessionId").isMongoId().withMessage("Valid session ID is required"),
  body("name").notEmpty().withMessage("Term name is required"),
];

export const updateTermValidator = [
  param("id").isMongoId().withMessage("Invalid term ID"),
];
