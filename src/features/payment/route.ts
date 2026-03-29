import express, { Router } from "express";
import authenticator from "../../middleware/authenticator";
import { finalizeStudentRegistration, getPaymentHistory, getUserPaymentHistory, userRegistrationPayment } from "./controller";

const router = Router()

router.route('/').get(authenticator, getPaymentHistory)
router.route("/registration-fee").get(authenticator, userRegistrationPayment)
router.route("/user/:userId").get(authenticator, getUserPaymentHistory)

export default router