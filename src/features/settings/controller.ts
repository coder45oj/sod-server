import { NextFunction, Response } from "express";
import { Req } from "../../types";
import response from "../../utilities/response";
import { Settings } from "./model";

export const getSettings = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({
        registrationFee: 2000,
        manualOrderFee: 7500,
        stripeFeePercentage: 2.9,
        stripeFixedFee: 30,
      });
    }
    response(res, 200, "Settings fetched successfully", {
      ...settings.toObject(),
      stripeFeePercentage: settings.stripeFeePercentage ?? 2.9,
      stripeFixedFee: settings.stripeFixedFee ?? 30,
    });
  } catch (error) {
    next(error);
  }
};

export const updateSettings = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  const { registrationFee, manualOrderFee, stripeFeePercentage, stripeFixedFee, zelleEmail, zelleName, manualOrderZelleEmail, manualOrderZelleName } = req.body;

  // At least one field must be provided
  const hasRegistrationFee = registrationFee !== undefined;
  const hasManualOrderFee = manualOrderFee !== undefined;
  const hasStripeFeePercent = stripeFeePercentage !== undefined;
  const hasStripeFixedFee = stripeFixedFee !== undefined;
  const hasZelleUpdate = zelleEmail !== undefined || zelleName !== undefined;
  const hasManualOrderZelleUpdate = manualOrderZelleEmail !== undefined || manualOrderZelleName !== undefined;

  if (!hasRegistrationFee && !hasManualOrderFee && !hasStripeFeePercent && !hasStripeFixedFee && !hasZelleUpdate && !hasManualOrderZelleUpdate) {
    return response(res, 400, "At least one setting field is required");
  }

  if (hasRegistrationFee && typeof registrationFee !== "number") {
    return response(res, 400, "Valid registrationFee is required");
  }

  if (hasManualOrderFee && typeof manualOrderFee !== "number") {
    return response(res, 400, "Valid manualOrderFee is required");
  }

  if (hasStripeFeePercent && (typeof stripeFeePercentage !== "number" || stripeFeePercentage < 0)) {
    return response(res, 400, "Valid stripeFeePercentage is required");
  }

  if (hasStripeFixedFee && (typeof stripeFixedFee !== "number" || stripeFixedFee < 0)) {
    return response(res, 400, "Valid stripeFixedFee is required");
  }

  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({
        registrationFee: registrationFee ?? 2000,
        manualOrderFee: manualOrderFee ?? 7500,
        stripeFeePercentage: stripeFeePercentage ?? 2.9,
        stripeFixedFee: stripeFixedFee ?? 30,
      });
    }

    if (hasRegistrationFee) settings.registrationFee = registrationFee;
    if (hasManualOrderFee) settings.manualOrderFee = manualOrderFee;
    if (hasStripeFeePercent) settings.stripeFeePercentage = stripeFeePercentage;
    if (hasStripeFixedFee) settings.stripeFixedFee = stripeFixedFee;
    if (zelleEmail !== undefined) settings.zelleEmail = zelleEmail;
    if (zelleName !== undefined) settings.zelleName = zelleName;
    if (manualOrderZelleEmail !== undefined) settings.manualOrderZelleEmail = manualOrderZelleEmail;
    if (manualOrderZelleName !== undefined) settings.manualOrderZelleName = manualOrderZelleName;

    await settings.save();
    response(res, 200, "Settings updated successfully", {
      ...settings.toObject(),
      stripeFeePercentage: settings.stripeFeePercentage ?? 2.9,
      stripeFixedFee: settings.stripeFixedFee ?? 30,
    });
  } catch (error) {
    next(error);
  }
};
