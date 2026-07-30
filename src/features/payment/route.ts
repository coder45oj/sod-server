import express, { Router } from "express";
import authenticator from "../../middleware/authenticator";
import adminOnly from "../../middleware/adminOnly";
import { getPaymentHistory, getUserPaymentHistory, userRegistrationPayment, adminDeletePayment } from "./controller";

const router = Router()

router.route('/').get(authenticator, getPaymentHistory)
router.route("/registration-fee").get(authenticator, userRegistrationPayment)
router.route("/user/:userId").get(authenticator, getUserPaymentHistory)
router.route("/:id").delete(authenticator, adminOnly, adminDeletePayment)

export default router