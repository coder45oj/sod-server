import { Response, NextFunction } from "express";
import response from "../utilities/response";
import { Req } from "../types";

export default (req: Req, res: Response, next: NextFunction) => {
  if (req.user?.type === "admin" || req.user?.type === "super") {
    next();
  } else {
    return response(res, 403, "Access denied. Admins only.");
  }
};
