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
  body("region").trim().notEmpty().withMessage("Region is required"),
  body("province").trim().notEmpty().withMessage("Province is required"),
  body("zone").trim().notEmpty().withMessage("Zone is required"),
  body("zoneShortCode")
    .trim()
    .notEmpty()
    .withMessage("Zone short code is required")
    .matches(/^\S+$/)
    .withMessage("Zone short code cannot contain spaces")
    .isLength({ min: 1, max: 10 })
    .withMessage("Zone short code must be 1–10 characters"),
  body("address").trim().notEmpty().withMessage("Street address is required"),
  body("city").trim().notEmpty().withMessage("City is required"),
  body("state").trim().notEmpty().withMessage("State is required"),
  body("postalCode").trim().notEmpty().withMessage("Postal code is required"),
  body("country").trim().notEmpty().withMessage("Country is required"),
  body("landmark").trim().notEmpty().withMessage("Landmark is required"),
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
  body("region").optional().trim().notEmpty().withMessage("Region cannot be empty"),
  body("province").optional().trim().notEmpty().withMessage("Province cannot be empty"),
  body("zone").optional().trim().notEmpty().withMessage("Zone cannot be empty"),
  body("zoneShortCode")
    .optional()
    .trim()
    .notEmpty()
    .matches(/^\S+$/)
    .withMessage("Zone short code cannot contain spaces")
    .isLength({ min: 1, max: 10 })
    .withMessage("Zone short code must be 1–10 characters"),
  body("address").optional().trim().notEmpty().withMessage("Street address cannot be empty"),
  body("city").optional().trim().notEmpty().withMessage("City cannot be empty"),
  body("state").optional().trim().notEmpty().withMessage("State cannot be empty"),
  body("postalCode").optional().trim().notEmpty().withMessage("Postal code cannot be empty"),
  body("country").optional().trim().notEmpty().withMessage("Country cannot be empty"),
  body("landmark").optional().trim().notEmpty().withMessage("Landmark cannot be empty"),
];
