import express, { Router } from "express";
import authenticator from "../../middleware/authenticator";
import { finalizeStudentRegistration, userRegistrationPayment } from "./controller";

const router = Router()

router.route("/registration-fee").get(authenticator, userRegistrationPayment)
router.route("/webhook").post(express.raw({ type: "application/json" }), finalizeStudentRegistration)

export default router