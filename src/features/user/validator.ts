import { body } from "express-validator";
import { isReasonableDateOfBirth, isReasonableBirthday } from "../../utilities/dateValidation";
import { HEIGHT_VALUES } from "./intake";

export const passwordValidator = [
  body("password", "Password is required")
    .trim()
    .notEmpty()
    .isStrongPassword()
    .withMessage(
      "Password must be at least 8 characters including a lowercase letter, an uppercase letter,a special symbol and a number",
    ),
];

export const userValidator = [
  body("firstName", "Fullname is required")
    .trim()
    .notEmpty()
    .isString(),
  body("lastName", "Username is required")
    .trim()
    .notEmpty()
    .isString(),
  body("email", "Email is required")
    .trim()
    .isEmail()
    .withMessage("Email address is invalid"),
  body("phone", "Phone number is required").trim().notEmpty().isNumeric(),
  // ...passwordValidator,
];

export const createUserValidator = [
  body("firstName", "Fullname is required")
    .trim()
    .notEmpty()
    .isString(),
  body("lastName", "Username is required")
    .trim()
    .notEmpty()
    .isString(),
  body("email", "Email is required")
    .trim()
    .isEmail()
    .withMessage("Email address is invalid"),
  body("phone", "Phone number is required").trim().notEmpty().isNumeric(),
  // ...passwordValidator,
];

export const updateUserValidator = [
  body("firstName").optional().trim().isString(),
  body("lastName").optional().trim().isString(),
  body("phone").optional().trim().isString(),
  body("address").optional().trim().isString(),
  body("state").optional().trim().isString(),
  // body("description").optional().trim().isString(),
  body("birthday")
    .optional()
    .isISO8601()
    .custom((value) => {
      if (!isReasonableBirthday(value)) throw new Error("Birthday must be a realistic date in the past");
      return true;
    }),
  body("intakeFormData.personalInfo.dateOfBirth")
    .optional()
    .isISO8601()
    .custom((value) => {
      if (!isReasonableDateOfBirth(value)) throw new Error("Date of birth must be a realistic past date and the student must be at least 15 years old");
      return true;
    }),
  // body("socialLinks.twitter").optional().trim().isString(),
  // body("socialLinks.instagram").optional().trim().isString(),
  // body("socialLinks.facebook").optional().trim().isString(),
  // body("socialLinks.linkedin").optional().trim().isString(),
  // body("socialLinks.tiktok").optional().trim().isString(),
  body("intakeFormData").optional().isObject(),
  body("intakeFormData.personalInfo").optional().isObject(),
  body("intakeFormData.spiritualExperience").optional().isObject(),
  body("intakeFormData.educationalExperience").optional().isObject(),
  body("intakeFormData.employmentStatus").optional().isObject(),
  body("intakeFormData.declaration").optional().isObject(),
  body("intakeFormData.spiritualExperience.bornAgain")
    .optional()
    .isIn(["yes", "no"]),
  body("intakeFormData.spiritualExperience.holyGhostBaptized")
    .optional()
    .isIn(["yes", "no"]),
  body("intakeFormData.spiritualExperience.waterImmersionBaptized")
    .optional()
    .isIn(["yes", "no"]),
  body("intakeFormData.personalInfo.height")
    .optional()
    .isIn([...HEIGHT_VALUES]),
  body("intakeFormData.employmentStatus.status")
    .optional()
    .isIn(["Employed", "Unemployed", "Retired"]),
  body("intakeFormData.declaration.agreed").optional().isBoolean(),
];
