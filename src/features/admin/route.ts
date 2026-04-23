import express from "express";
import authenticator from "../../middleware/authenticator";
import validateAdmin from "../../middleware/validateAdmin";
import {
  inviteCoordinator,
  updateCoordinatorAssignment,
  updateCoordinatorDeactivation,
} from "./controller";
const router = express.Router();

router
  .route("/invite-coordinator")
  .post(authenticator, validateAdmin, inviteCoordinator);
router
  .route("/coordinators/:id/assignment")
  .patch(authenticator, validateAdmin, updateCoordinatorAssignment);
router
  .route("/coordinators/:id/deactivation")
  .patch(authenticator, validateAdmin, updateCoordinatorDeactivation);

export default router;
