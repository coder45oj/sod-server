import express from "express";
import {
  getSessions,
  createSession,
  updateSession,
  deleteSession,
  getTerms,
  createTerm,
  updateTerm,
  deleteTerm,
} from "./controller";
import authenticator from "../../../middleware/authenticator";
import adminOnly from "../../../middleware/adminOnly";
import validateCoordinator from "../../../middleware/validateCoordinator";
import { createSessionValidator, createTermValidator } from "./validator";
import validator from "../../../middleware/validator";

const router = express.Router();

router
  .route("/")
  .get(authenticator, validateCoordinator, getSessions)
  .post(authenticator, adminOnly, createSessionValidator, validator, createSession);

router
  .route("/:id")
  .patch(authenticator, adminOnly, updateSession)
  .delete(authenticator, adminOnly, deleteSession);

router
  .route("/terms")
  .get(authenticator, validateCoordinator, getTerms)
  .post(authenticator, adminOnly, createTermValidator, validator, createTerm);

router
  .route("/terms/:id")
  .patch(authenticator, adminOnly, updateTerm)
  .delete(authenticator, adminOnly, deleteTerm);

export default router;
