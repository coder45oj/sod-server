import { Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";

import { createUser } from "../user/service";
import { User } from "../user/model";
import response from "../../utilities/response";
import { titleCaseName } from "../../utilities/helpers";
import { createToken, verifyToken } from "../token/service";
import mailer from "../../service/mailer";
import { signJWT } from "../../utilities/JWT";
import { Req } from "../../types";
import { shapeUserResponse } from "../../utilities/shapeUserResponse";

const getCoordinatorStatus = (user: {
  type?: string;
  emailVerified?: boolean;
  deactivated?: boolean;
  center?: unknown;
}) => {
  if (user.type !== "coordinator") return undefined;
  if (!user.emailVerified) return "pending";
  if (user.deactivated) return "deactivated";
  if (!user.center) return "unassigned";
  return "assigned";
};

export const signup = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const exists = await User.findOne({
      email: req.body.email,
    });

    if (exists) {
      if (exists.emailVerified) {
        return response(res, 409, "email already exists");
      }
      // Unverified signup — likely a mistyped detail. Delete the old
      // record and let them re-register with corrected info.
      await User.findByIdAndDelete(exists._id);
    }
    const creationResult = await createUser({
      ...req.body,
      center: req.body.centerId,
    });
    if (!creationResult.status) throw creationResult.data;
    return response(res, 201, "Your account was successfully created.");
  } catch (error) {
    next(error);
  }
};

export const verifyEmail = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { token, email } = req.body;
    const verifyTokenResult = await verifyToken(token, email, "verifyEmail");
    if (!verifyTokenResult.status)
      return response(res, 401, verifyTokenResult.message);
    return response(res, 200, "Your account has been activated");
  } catch (error) {
    next(error);
  }
};

export const requestResendPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, type } = req.body;
    if (!type) return response(res, 400, "Type is required");
    const subject =
      type === "resetPassword" ? "Password Reset" : "Account Verification";
    const text =
      type === "resetPassword"
        ? "reset your password"
        : "verify your account creation";
    const user = await User.findOne({ email });
    if (!user)
      return response(res, 404, "You have no account with us, kindly sign up");
    const tokenResult = await createToken(user, type);
    if (!tokenResult.status) return response(res, 400, tokenResult.message);
    await mailer(email, subject, tokenResult.data, "password_reset");
    return response(res, 200, "A token has been sent to your mail");
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { token, password, email } = req.body;
    const verifyTokenResult = await verifyToken(
      token,
      email,
      "resetPassword",
      password,
    );
    if (!verifyTokenResult.status)
      return response(res, 401, verifyTokenResult.message);
    return response(res, 200, "Password reset successful");
  } catch (error) {
    next(error);
  }
};

export const requestPasswordChange = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { oldPassword, password } = req.body;
    const user = await User.findById(req.user?._id);
    if (!user) return response(res, 404, "User does not exist");

    const isPassword = bcrypt.compareSync(oldPassword, user.password);
    if (!isPassword) return response(res, 401, "Invalid password");

    const tokenResult = await createToken(user, "resetPassword");
    if (!tokenResult.status) return response(res, 400, tokenResult.message);

    await mailer(
      user.email,
      "Password Reset",
      tokenResult.data,
      "password_reset",
    );

    return response(
      res,
      200,
      "A confirmation token has been sent to your mail",
    );
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { oldPassword, password } = req.body;
    const user = await User.findById(req?.user?._id);
    if (!user) return response(res, 404, "User does not exist");
    const isPassword = bcrypt.compareSync(oldPassword, user.password);
    if (!isPassword) return response(res, 401, "Invalid Password");
    user.password = password;
    await user.save();
    return response(res, 200, "Password reset successful");
  } catch (error) {
    next(error);
  }
};

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user)
      return response(res, 401, "The email address is not valid", null);
    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) return response(res, 401, "Invalid Password");
    if (!user.emailVerified)
      return response(
        res,
        402,
        "Your account has not been activated, Kindly verify your mail to activate your account",
      );
    if (user.deactivated)
      return response(
        res,
        403,
        "Your account has been deactivated, kindly contact Admin to reactivate your account",
      );
    // if (user.type === "user")
    //   return response(
    //     res,
    //     400,
    //     "Invalid user account"
    //   );
    const token = signJWT({ _id: user._id });
    await User.findByIdAndUpdate(user._id, { status: "active" });

    const sanitizedUser = await User.findById(user._id)
      .select("-password")
      .populate("center", "name");
    const userData = sanitizedUser
      ? shapeUserResponse(sanitizedUser.toObject())
      : null;
    return response(res, 200, `Welcome ${titleCaseName(sanitizedUser?.firstName || "")}`, {
      token,
      user: userData
        ? {
            ...userData,
            coordinatorStatus: getCoordinatorStatus(userData),
          }
        : null,
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (req: Req, res: Response, next: NextFunction) => {
  try {
    await User.findByIdAndUpdate(req.user?._id, {
      status: "inactive",
      loginLast: new Date(),
    });
    return response(res, 200, "Successfully logged out");
  } catch (error) {
    next(error);
  }
};
