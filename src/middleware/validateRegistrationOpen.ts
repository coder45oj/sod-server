import { NextFunction, Request, Response } from "express";
import Registration from "../features/registration/model";
import { AcademicSession } from "../features/academic/session/model";
import response from "../utilities/response";

export const validateRegistrationOpen = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const currentSession = await AcademicSession.findOne({ isCurrent: true }).lean();
    if (!currentSession) {
      return response(res, 403, "No active academic session configured");
    }

    const registration = await Registration.findOne({ sessionId: currentSession._id });

    if (!registration)
      return response(res, 403, "Registration has not been configured for the current session");

    const nowTime = Date.now();
    const startTime = registration.startDate.getTime();
    const endTime = registration.endDate.getTime();

    if (nowTime < startTime)
      return response(res, 403, "Registration has not opened yet");

    if (nowTime > endTime)
      return response(res, 403, "Registration is now closed");

    next();
  } catch (error) {
    next(error);
  }
};

export default validateRegistrationOpen;
