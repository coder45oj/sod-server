import express from "express";
import { getSubjects, createSubject, updateSubject, deleteSubject } from "./controller";
import authenticator from "../../../middleware/authenticator";
import adminOnly from "../../../middleware/adminOnly";
import { createSubjectValidator } from "./validator";
import validator from "../../../middleware/validator";

const router = express.Router();

router
  .route("/")
  .get(authenticator, getSubjects)
  .post(authenticator, adminOnly, createSubjectValidator, validator, createSubject);

router
  .route("/:id")
  .patch(authenticator, adminOnly, updateSubject)
  .delete(authenticator, adminOnly, deleteSubject);

export default router;
