import { Router } from "express";
import {
  getAllRegistrationWindows,
  getRegistrationWindow,
  setRegistrationWindow,
  updateRegistrationWindow,
} from "./controller";
import authenticator from "../../middleware/authenticator";
import validateAdmin from "../../middleware/validateAdmin";
import validateCoordinator from "../../middleware/validateCoordinator";
import { registrationWindowValidator } from "./validator";
import validator from "../../middleware/validator";

const router = Router();

router.post(
  "/window",
  authenticator,
  validateAdmin,
  registrationWindowValidator,
  validator,
  setRegistrationWindow,
);
router.get("/window", getRegistrationWindow);
router.get(
  "/window/all",
  authenticator,
  validateCoordinator,
  getAllRegistrationWindows,
);
router.put(
  "/window/:id",
  authenticator,
  validateAdmin,
  registrationWindowValidator,
  validator,
  updateRegistrationWindow,
);

export default router;
