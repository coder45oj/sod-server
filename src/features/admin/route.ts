import express from "express";
import authenticator from "../../middleware/authenticator";
import validateAdmin from "../../middleware/validateAdmin";
import {
  inviteCoordinator,
  deleteInvite,
  updateCoordinatorAssignment,
  updateCoordinatorDeactivation,
  adminDeleteUser,
} from "./controller";
const router = express.Router();

router
  .route("/invite-coordinator")
  .post(authenticator, validateAdmin, inviteCoordinator);

router
  .route("/invite-coordinator/:id")
  .delete(authenticator, validateAdmin, deleteInvite);
router
  .route("/coordinators/:id/assignment")
  .patch(authenticator, validateAdmin, updateCoordinatorAssignment);
router
  .route("/coordinators/:id/deactivation")
  .patch(authenticator, validateAdmin, updateCoordinatorDeactivation);
router
  .route("/users/:id")
  .delete(authenticator, validateAdmin, adminDeleteUser);

export default router;
