import express from "express";
import {
  getResults,
  getMyResults,
  createResult,
  updateResult,
  publishResults,
  getResultById,
  bulkUploadResults,
  getResultPdf,
  getResultTemplate,
} from "./controller";
import authenticator from "../../../middleware/authenticator";
import coordinatorOnly from "../../../middleware/coordinatorOnly";
import validateCoordinator from "../../../middleware/validateCoordinator";
import { createResultValidator, updateResultValidator } from "./validator";
import validator from "../../../middleware/validator";
import { parser } from "../../../middleware/file-handler";

const router = express.Router();

router
  .route("/")
  .get(authenticator, validateCoordinator, getResults)
  .post(authenticator, coordinatorOnly, createResultValidator, validator, createResult);

router.get("/my", authenticator, getMyResults);

router.post(
  "/bulk-upload",
  authenticator,
  coordinatorOnly,
  parser.single("file"),
  bulkUploadResults,
);

router.get("/template", authenticator, getResultTemplate);

router.post("/publish", authenticator, coordinatorOnly, publishResults);

router.get("/:id/pdf", authenticator, getResultPdf);

router
  .route("/:id")
  .get(authenticator, getResultById)
  .patch(authenticator, coordinatorOnly, updateResultValidator, validator, updateResult);

export default router;