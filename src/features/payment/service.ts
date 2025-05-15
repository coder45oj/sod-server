import stripePackage from "stripe";
import { Config } from "./controller";

// if (!process.env.STRIPE_SECRET_KEY) {
//     throw new Error("STRIPE_SECRET_KEY is not defined in the environment variables.");
// }
const stripe = new stripePackage(process.env.STRIPE_SECRET_KEY || "");

export const createPaymentIntent = async (data: Config) => {
    const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [
            {
                price_data: {
                    currency: data.currency,
                    product_data: {
                        name: "Registration Fee",
                    },
                    unit_amount: data.amount,
                },
                quantity: 1,
            },
        ],
        metadata: {
            user: data.user ? data.user.toString() : "",
        },
        mode: "payment",
        success_url: data.successUrl,
        cancel_url: data.cancelUrl,
    });

    return session;
};
