import { Router } from "express";

import {
  signup,
  verifyEmail,
  requestResendPassword,
  resetPassword,
  login,
  logout,
  changePassword,
  requestPasswordChange,
} from "./controller";
import authenticator from "../../middleware/authenticator";
import { userValidator, passwordValidator } from "../user/validator";
import validator from "../../middleware/validator";
import { acceptInvite } from "../admin/controller";
import validateRegistrationOpen from "../../middleware/validateRegistrationOpen";

const router = Router();

router.post(
  "/register",
  validateRegistrationOpen,
  userValidator,
  validator,
  signup,
);
router.post("/verify-Email", verifyEmail);
router.post("/accept-invite/:token", acceptInvite);
router.post("/request-token", requestResendPassword);
router.post("/reset-password", passwordValidator, validator, resetPassword);
router.post(
  "/request-password-change",
  authenticator,
  passwordValidator,
  validator,
  requestPasswordChange,
);
router.post(
  "/change-password",
  authenticator,
  passwordValidator,
  validator,
  changePassword,
);
router.post("/login", login);
router.post("/logout", authenticator, logout);

export default router;
