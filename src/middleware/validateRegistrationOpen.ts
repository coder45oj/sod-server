import { NextFunction, Request, Response } from "express";
import Registration from "../features/registration/model";
import response from "../utilities/response";

export const validateRegistrationOpen = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const registration = await Registration.findOne({})
      .sort({ createdAt: -1 });

    if (!registration)
      return response(res, 403, "No registration window has been configured");

    if (Date.now() < registration.startDate.getTime())
      return response(res, 403, "Registration window has not opened yet");

    if (Date.now() > registration.endDate.getTime())
      return response(res, 403, "Registration window is now closed");

    next();
  } catch (error) {
    next(error);
  }
};

export default validateRegistrationOpen;
