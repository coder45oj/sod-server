import mailer from "../../service/mailer";
import { User } from "../user/model";
import { createNotification } from "../notification/service";
import { NotificationType } from "../notification/model";
import { ManualOrderType } from "./model";

const formatMoney = (amount: number) =>
  `$${(amount / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const sendCoordinatorReceipt = async (
  order: ManualOrderType,
  firstName?: string,
) => {
  try {
    let resolvedFirstName = firstName;
    if (!resolvedFirstName) {
      const coordinator = await User.findById(order.coordinatorId)
        .select("firstName")
        .lean();
      resolvedFirstName = (coordinator as any)?.firstName;
    }

    await mailer(
      order.coordinatorEmail,
      "Manual Books Order Confirmation",
      {
        firstName: resolvedFirstName || "",
        name: order.coordinatorName,
        centerName: order.centerName,
        zone: order.zone,
        amount: formatMoney(order.amount),
        quantity: order.quantity,
        paymentMethod: order.paymentMethod.toUpperCase(),
        mailingAddress: order.mailingAddress,
        concerns: order.concerns || "None",
        date: new Date().toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
        status: order.status,
      },
      "manual_order_receipt",
    );
  } catch (error) {
    console.warn("Failed to send manual order receipt email:", error);
  }
};

export const notifyAdmin = async (order: ManualOrderType) => {
  const adminEmail = process.env.ADMIN_EMAIL || process.env.MAIL_SENDER || "";
  if (!adminEmail) return;

  try {
    await mailer(
      adminEmail,
      `Manual Books Order – ${order.centerName}`,
      {
        name: order.coordinatorName,
        email: order.coordinatorEmail,
        centerName: order.centerName,
        zone: order.zone,
        phone: order.phone,
        zonalCoordinatorName: order.zonalRegionalCoordinatorName,
        quantity: order.quantity,
        amount: formatMoney(order.amount),
        mailingAddress: order.mailingAddress,
        concerns: order.concerns || "None",
        paymentMethod: order.paymentMethod.toUpperCase(),
        status: order.status,
        dashboardUrl: (process.env.BASEURL || "") + "/dashboard",
        date: new Date().toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
      },
      "manual_order_admin_notify",
    );
  } catch (error) {
    console.warn("Failed to send admin manual order email:", error);
  }
};

/**
 * Announce a manual order that is now actionable — the coordinator receipt,
 * the admin email and the admin dashboard notification.
 *
 * For Stripe this must only run once the payment has actually gone through
 * (i.e. from the webhook), never at checkout-session creation time, otherwise
 * an abandoned checkout still notifies everyone about an order that was never
 * paid for. Zelle orders call this at submission time because the coordinator
 * has committed to paying out of band and admin has to chase the confirmation.
 */
export const notifyManualOrderPlaced = async (
  order: ManualOrderType,
  firstName?: string,
) => {
  await sendCoordinatorReceipt(order, firstName);
  await notifyAdmin(order);

  try {
    await createNotification({
      roleRecipient: "admin",
      type: NotificationType.ORDER_PLACED,
      message: `New manual order placed by ${order.coordinatorName} — ${order.centerName}.`,
    });
  } catch (error) {
    console.warn("Failed to create manual order notification:", error);
  }
};
