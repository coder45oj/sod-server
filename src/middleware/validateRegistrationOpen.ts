import { NextFunction, Request, Response } from "express";
import Registration from "../features/registration/model";
import response from "../utilities/response";

export const validateRegistrationOpen = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const registration = await Registration.findOne({}).sort({ createdAt: -1 });

    if (!registration)
      return response(res, 403, "Registration has not been configured");

    const now = new Date();

    if (now < registration.startDate)
      return response(res, 403, "Registration has not opened yet");

    if (now > registration.endDate)
      return response(res, 403, "Registration is now closed");

    next();
  } catch (error) {
    next(error);
  }
};

export default validateRegistrationOpen;
