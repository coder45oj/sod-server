import { body } from "express-validator";

export const createCenterValidator = [
  body("name").trim().notEmpty().withMessage("Center name is required"),
  body("shortCode")
    .trim()
    .notEmpty()
    .withMessage("Short code is required")
    .matches(/^\S+$/)
    .withMessage("Short code cannot contain spaces")
    .isLength({ min: 2, max: 10 })
    .withMessage("Short code must be 2–10 characters"),
  body("province").optional().trim().isString(),
  body("zone").optional().trim().isString(),
  body("zoneShortCode")
    .optional()
    .trim()
    .isLength({ min: 1, max: 10 })
    .withMessage("Zone short code must be 1–10 characters"),
];

export const updateCenterValidator = [
  body("name").optional().trim().notEmpty().withMessage("Center name cannot be empty"),
  body("shortCode")
    .optional()
    .trim()
    .notEmpty()
    .matches(/^\S+$/)
    .withMessage("Short code cannot contain spaces")
    .isLength({ min: 2, max: 10 })
    .withMessage("Short code must be 2–10 characters"),
  body("province").optional().trim().isString(),
  body("zone").optional().trim().isString(),
  body("zoneShortCode")
    .optional()
    .trim()
    .matches(/^\S*$/)
    .withMessage("Zone short code cannot contain spaces")
    .isLength({ min: 1, max: 10 })
    .withMessage("Zone short code must be 1–10 characters"),
];
