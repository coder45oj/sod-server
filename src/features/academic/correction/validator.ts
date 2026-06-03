import { body, param } from "express-validator";

export const createCorrectionValidator = [
  body("resultId").isMongoId().withMessage("Valid result ID is required"),
  body("subjectId").isMongoId().withMessage("Valid subject ID is required"),
  body("requestedScore")
    .isFloat({ min: 0, max: 100 })
    .withMessage("Requested score must be between 0 and 100"),
  body("reason")
    .notEmpty()
    .withMessage("Reason for correction is required"),
];

export const resolveCorrectionValidator = [
  param("id").isMongoId().withMessage("Invalid correction ID"),
  body("status")
    .isIn(["approved", "rejected"])
    .withMessage("Status must be approved or rejected"),
];
