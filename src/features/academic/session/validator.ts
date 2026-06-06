import { body, param } from "express-validator";

export const createSessionValidator = [
  body("name").notEmpty().withMessage("Session name is required"),
  body("startYear").isInt({ min: 1900 }).withMessage("Valid start year is required"),
  body("endYear").isInt({ min: 1900 }).withMessage("Valid end year is required"),
];

export const updateSessionValidator = [
  param("id").isMongoId().withMessage("Invalid session ID"),
];

export const createYearValidator = [
  body("sessionId").isMongoId().withMessage("Valid session ID is required"),
  body("name").notEmpty().withMessage("Year name is required"),
  body("number").isInt({ min: 1, max: 10 }).withMessage("Year number must be between 1 and 10"),
];

export const updateYearValidator = [
  param("id").isMongoId().withMessage("Invalid year ID"),
];