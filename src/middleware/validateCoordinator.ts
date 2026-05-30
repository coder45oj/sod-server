import { Response, NextFunction } from "express";

import { Req } from "../types";
import response from "../utilities/response";

export default async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { user } = req;
    if (
      !user ||
      (user?.type !== "coordinator" &&
        user?.type !== "admin" &&
        user?.type !== "super")
    )
      return response(res, 401, "Not authorized to complete action");
    next();
  } catch (error) {
    next(error);
  }
};
