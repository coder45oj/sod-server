import stripePackage from "stripe";
import { Config } from "./controller";
import {
  getStripeFeeConfig,
  calculateGrossAmount,
} from "../../utilities/stripeFee";

const stripe = new stripePackage(process.env.STRIPE_SECRET_KEY || "");

export const createPaymentIntent = async (data: Config) => {
  const config = await getStripeFeeConfig();
  const grossAmount = calculateGrossAmount(
    data.amount,
    config.percentage,
    config.fixedFee,
  );
  const stripeFee = grossAmount - data.amount;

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
      ...(stripeFee > 0
        ? [
            {
              price_data: {
                currency: data.currency,
                product_data: {
                  name: "Stripe processing fee",
                },
                unit_amount: stripeFee,
              },
              quantity: 1,
            },
          ]
        : []),
    ],
    metadata: {
      user: data.user ? data.user.toString() : "",
      registrationNetAmount: data.amount.toString(),
    },
    mode: "payment",
    success_url: data.successUrl,
    cancel_url: data.cancelUrl,
  });

  return session;
};
