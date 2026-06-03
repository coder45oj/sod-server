import { body, param } from "express-validator";

export const createResultValidator = [
  body("studentId").isMongoId().withMessage("Valid student ID is required"),
  body("sessionId").isMongoId().withMessage("Valid session ID is required"),
  body("termId").isMongoId().withMessage("Valid term ID is required"),
  body("subjects")
    .isArray({ min: 1 })
    .withMessage("At least one subject is required"),
  body("subjects.*.subjectId")
    .isMongoId()
    .withMessage("Valid subject ID is required"),
  body("subjects.*.score")
    .isFloat({ min: 0, max: 100 })
    .withMessage("Score must be between 0 and 100"),
];

export const updateResultValidator = [
  param("id").isMongoId().withMessage("Invalid result ID"),
  body("subjects")
    .optional()
    .isArray({ min: 1 })
    .withMessage("At least one subject is required"),
  body("subjects.*.subjectId")
    .optional()
    .isMongoId()
    .withMessage("Valid subject ID is required"),
  body("subjects.*.score")
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage("Score must be between 0 and 100"),
];
