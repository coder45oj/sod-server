import express from "express";
import {
  activateSession,
  getSessions,
  createSession,
  updateSession,
  deleteSession,
  getYears,
  createYear,
  updateYear,
  deleteYear,
} from "./controller";
import authenticator from "../../../middleware/authenticator";
import adminOnly from "../../../middleware/adminOnly";
import validateCoordinator from "../../../middleware/validateCoordinator";
import { createSessionValidator, updateSessionValidator, createYearValidator } from "./validator";
import validator from "../../../middleware/validator";

const router = express.Router();

router
  .route("/")
  .get(authenticator, validateCoordinator, getSessions)
  .post(authenticator, adminOnly, createSessionValidator, validator, createSession);

router
  .route("/:id")
  .patch(authenticator, adminOnly, updateSessionValidator, validator, updateSession)
  .delete(authenticator, adminOnly, deleteSession);

router.patch("/:id/activate", authenticator, adminOnly, activateSession);

router
  .route("/years")
  .get(authenticator, validateCoordinator, getYears)
  .post(authenticator, adminOnly, createYearValidator, validator, createYear);

router
  .route("/years/:id")
  .patch(authenticator, adminOnly, updateYear)
  .delete(authenticator, adminOnly, deleteYear);

export default router;