import { NextFunction, Response } from "express";
import { Req } from "../../types";
import response from "../../utilities/response";
import { Settings } from "./model";

export const getSettings = async (req: Req, res: Response, next: NextFunction) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({ registrationFee: 1000 });
    }
    response(res, 200, "Settings fetched successfully", settings);
  } catch (error) {
    next(error);
  }
};

export const updateSettings = async (req: Req, res: Response, next: NextFunction) => {
  const { registrationFee } = req.body;

  if (registrationFee === undefined || typeof registrationFee !== "number") {
    return response(res, 400, "Valid registrationFee is required");
  }

  try {
    let settings = await Settings.findOne();
    if (settings) {
      settings.registrationFee = registrationFee;
      await settings.save();
    } else {
      settings = await Settings.create({ registrationFee });
    }
    response(res, 200, "Settings updated successfully", settings);
  } catch (error) {
    next(error);
  }
};
