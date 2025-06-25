import express, { Router } from "express";
import authenticator from "../../middleware/authenticator";
import { finalizeStudentRegistration, getPaymentHistory, userRegistrationPayment } from "./controller";

const router = Router()

router.route('/').get(authenticator, getPaymentHistory)
router.route("/registration-fee").get(authenticator, userRegistrationPayment)

export default router