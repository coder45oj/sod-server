import { body, param } from "express-validator";

export const createResultValidator = [
  body("studentId").isMongoId().withMessage("Valid student ID is required"),
  body("sessionId").isMongoId().withMessage("Valid session ID is required"),
  body("yearScores")
    .isArray({ min: 1 })
    .withMessage("At least one year score is required"),
  body("yearScores.*.yearId")
    .isMongoId()
    .withMessage("Valid year ID is required"),
  body("yearScores.*.score")
    .isFloat({ min: 0, max: 100 })
    .withMessage("Score must be between 0 and 100"),
];

export const updateResultValidator = [
  param("id").isMongoId().withMessage("Invalid result ID"),
  body("yearScores")
    .optional()
    .isArray({ min: 1 })
    .withMessage("At least one year score is required"),
  body("yearScores.*.yearId")
    .optional()
    .isMongoId()
    .withMessage("Valid year ID is required"),
  body("yearScores.*.score")
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage("Score must be between 0 and 100"),
];