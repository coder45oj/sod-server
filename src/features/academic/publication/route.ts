import express from "express";
import {
  submitForPublication,
  getPublications,
  approvePublication,
  rejectPublication,
  lockResults,
} from "./controller";
import authenticator from "../../../middleware/authenticator";
import adminOnly from "../../../middleware/adminOnly";
import coordinatorOnly from "../../../middleware/coordinatorOnly";

const router = express.Router();

router
  .route("/")
  .get(authenticator, getPublications)
  .post(authenticator, coordinatorOnly, submitForPublication);

router.patch("/:id/approve", authenticator, adminOnly, approvePublication);
router.patch("/:id/reject", authenticator, adminOnly, rejectPublication);
router.patch("/lock", authenticator, adminOnly, lockResults);

export default router;
