import { Response, NextFunction } from "express";

import { User } from "../features/user/model";
import { decodeJWT } from "../utilities/JWT";
import response from "../utilities/response";
import { Req } from "../types";

export default async (req: Req, res: Response, next: NextFunction) => {
  try {
    let tokenStr = "";
    if (req.headers && req.headers.authorization) {
      const parts = req.headers.authorization.split(" ");
      if (parts.length === 2 && parts[0] === "Bearer") {
        tokenStr = parts[1];
      }
    } else if (req.query && req.query.token) {
      tokenStr = req.query.token as string;
    }

    if (tokenStr) {
      const decoded = decodeJWT(tokenStr);

      if (!decoded._id) return response(res, 401, "Invalid token");
      const user = await User.findById(decoded._id);
      if (!user) return response(res, 401, "Invalid token");
      if (user.deactivated)
        return response(
          res,
          403,
          "Your account has been deactivated, kindly contact the customer care to reactivate your account",
        );
      req.user = user;
      next();
    } else {
      return response(res, 401, "Authorization token is missing");
    }
  } catch (error) {
    next(error);
  }
};
