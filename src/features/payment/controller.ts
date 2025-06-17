import { NextFunction, Request, Response } from "express";
import stripePackage from "stripe";
import { Req } from "../../types";
import response from "../../utilities/response";
import { createPaymentIntent } from "./service";
import { Schema } from "mongoose";
import { generateMatricNumber } from "../matric/service";
import { User } from "../user/model";
import Payment from "./model";
import mailer from "../../service/mailer";
import moment from "moment";

const stripe = new stripePackage(process.env.STRIPE_SECRET_KEY || "");
export interface Config {
    currency: string;
    amount: number;
    user?: string | Schema.Types.ObjectId; // import ObjectId from 'mongodb' or 'mongoose'
    successUrl: string;
    cancelUrl: string;
}

export const userRegistrationPayment = async (req: Req, res: Response, next: NextFunction) => {
    const userId = req.user?._id

    const config = {
        user: userId,
        amount: 1000,
        currency: "usd",
        successUrl: process.env.BASEURL + "?success=true",
        cancelUrl: process.env.BASEURL + "?success=false",
    }

    try {
        const session = await createPaymentIntent(config)
        response(res, 200, "", { url: session.url });
    } catch (error) {
        next();
    }
}

export const finalizeStudentRegistration = async (req: Request, res: Response, next: NextFunction) => {
    const sig = req.headers["stripe-signature"];

    try {
        const event = stripe.webhooks.constructEvent(
            req.body,
            sig || "",
            process.env.STRIPE_WEBHOOK_SECRET || "" // Secret from Stripe dashboard
        );
        if (event.type === "checkout.session.completed") {
            const session = event.data.object;

            console.log({ session });

            // Extract metadata
            const userId = session.metadata?.user;
            if (!userId) return res.status(400).json({ message: "User ID missing in session metadata" });
            const student = await User.findById(userId);
            if (!student) return res.status(404).json({ message: "Student not found" });
            // create payment receipt

            console.log({ session });


            const existingPayment = await Payment.findOne({ stripeSessionId: session.id });
            if (existingPayment) return res.status(200).json({ received: true });
            const payment = await Payment.create({
                studentId: student?._id,
                stripeSessionId: session.id,
                amount: session.amount_subtotal,
                status: "paid",
                paidAt: new Date(),
            })
            if (student && !student.matricNumber) {
                const matricNumber = await generateMatricNumber(student.admissionYear, student.departmentCode);
                student.matricNumber = matricNumber;
                student.paymentStatus = 'paid';
                await student.save();

                // Send email with receipt and matric number (use Nodemailer or a service like SendGrid)
                await mailer(
                    student.email,
                    "Welcome Aboard – Your Matric Number Is Here",
                    { matricNumber, user: student.firstName + " " + student.lastName },
                    "completed_registration"
                );
                // await sendReceipt(student.email, matricNumber, session.amount_total);
                await mailer(
                    student.email,
                    "Your Payment Was Successful",
                    { name: student.firstName + " " + student.lastName, amount: payment.amount, ref: payment._id, date: moment(payment.createdAt).format("DD MMM, YYYY") },
                    "receipt"
                );

                console.log(`Matric number ${matricNumber} assigned to ${student.firstName}`);
            }
        }
    } catch (error) {
        next(error)
    }
}

