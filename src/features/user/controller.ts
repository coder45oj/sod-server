import { Response, NextFunction } from "express";

import { Req } from "../../types";
import { User, UserType } from "./model";
import response from "../../utilities/response";
import { deleteFile, fileUploader } from "../../middleware/file-handler";
import { Schema } from "mongoose";
import { buildQueryOptions } from "../../utilities/buildQueryOptions";
import { paginateQuery } from "../../utilities/pagination";

export const getUserById = async (
  req: Req,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = await User.findById(req.params._id).populate("center").lean();
    if (!user) return response(res, 404, "User does not exist");
    return response(res, 200, "User details", user);
  } catch (error) {
    next(error);
  }
};

export const fetchUser = async (
  req: Req,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = await User.findById(req.user?._id).populate("center", 'name');
    if (!user) return response(res, 404, "User does not exist");
    return response(res, 200, "User details", user);
  } catch (error) {
    next(error);
  }
};

export const fetchAllUsers = async (
  req: Req,
  res: Response,
  next: NextFunction
) => {
  const { page, limit, search,
    searchFields = '', sortBy, order, ...filters } = req.query
  try {
    // If the user is a coordinator, they should only be able to fetch users from their own center
    if (req.user?.type === "coordinator" && req.user?.center) {
      if (req.query.center && req.query.center !== req.user.center.toString()) {
        return response(res, 403, "You can only view users in your own center");
      }
      req.query.center = req.user.center.toString();
    }

    const { query, sort } = buildQueryOptions<UserType>(
      req.query,
      ["firstName", "lastName", "address", "center", "type"]
    );
    const result = await paginateQuery(User, query, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      sort,
      lean: true,
      populate: 'center',
      
    });
    return response(res, 200, "users fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (
  req: Req,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params

    const { user, body } = req;
    const query: { _id: Schema.Types.ObjectId | string | undefined } = { _id: user?._id }
    if (id) query._id = id

    const updatedUser = await User.findOneAndUpdate(
      { _id: id },
      { ...body },
      {
        new: true,
      }
    ).lean();
    if (!updatedUser) return response(res, 404, "User does not exist");
    return response(res, 200, "Profile updated", updatedUser);
  } catch (error) {
    next(error);
  }
};

export const deleteProfile = async (
  req: Req,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params

    const updatedUser = await User.findOneAndDelete({ _id: id });
    if (!updatedUser) return response(res, 404, "User does not exist");
    return response(res, 200, "User deleted");
  } catch (error) {
    next(error);
  }
};

export const uploadProfilePicture = async (
  req: Req,
  res: Response,
  next: NextFunction
) => {
  try {
    const { file } = req;
    if (!file) return response(res, 404, "Image was not uploaded");
    if (!file.mimetype.includes("image"))
      return response(res, 400, "You are expected to upload an image");
    const user = await User.findById(req?.user?._id);
    if (!user) return response(res, 404, "User does not exist");
    if (user?.avatar?.publicId) await deleteFile(user.avatar.publicId, "image");
    const { status, data, message } = await fileUploader(file.path);
    if (!status) return response(res, 400, message);
    user.avatar = { publicId: data.public_id, url: data.url };
    await user.save();
    return response(res, 200, "Profile picture uploaded");
  } catch (error) {
    next(error);
  }
};

export const deactivateAccount = async (
  req: Req,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = await User.findOneAndUpdate(
      { _id: req.user?._id },
      { deactivated: true },
      {
        new: true,
      }
    );
    if (!user) return response(res, 404, "User does not exist");
    return response(
      res,
      200,
      "Your account has been deactivated, kindly contact the customer care to reactivate your account"
    );
  } catch (error) {
    next(error);
  }
};
