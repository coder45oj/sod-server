import { Response, NextFunction } from "express";

import { Req } from "../../types";
import {
  Admin,
  Coordinator,
  Student,
  SuperAdmin,
  User,
  UserType,
} from "./model";
import response from "../../utilities/response";
import { titleCaseName } from "../../utilities/helpers";
import { deleteFile, fileUploader } from "../../middleware/file-handler";
import { Schema } from "mongoose";
import { AcademicSession } from "../academic/session/model";
import { buildQueryOptions } from "../../utilities/buildQueryOptions";
import { paginateQuery } from "../../utilities/pagination";
import { resolveIntakeState, hasCompletedIntake } from "./intake";
import mailer from "../../service/mailer";
import { signJWT } from "../../utilities/JWT";
import { shapeUserResponse } from "../../utilities/shapeUserResponse";

const getCoordinatorStatus = (user: Partial<UserType>) => {
  if (user.type !== "coordinator") return undefined;
  if (!user.emailVerified) return "pending";
  if (user.deactivated) return "deactivated";
  if (!user.center) return "unassigned";
  return "assigned";
};

const withCoordinatorStatus = <T extends Partial<UserType>>(user: T) => ({
  ...user,
  coordinatorStatus: getCoordinatorStatus(user),
});

export const getUserById = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = await User.findById(req.params._id).populate("center").lean();
    if (!user) return response(res, 404, "User does not exist");
    return response(
      res,
      200,
      "User details",
      withCoordinatorStatus(shapeUserResponse(user)),
    );
  } catch (error) {
    next(error);
  }
};

export const fetchUser = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = await User.findById(req.user?._id).populate("center", "name");
    if (!user) return response(res, 404, "User does not exist");
    return response(
      res,
      200,
      "User details",
      withCoordinatorStatus(shapeUserResponse(user.toObject())),
    );
  } catch (error) {
    next(error);
  }
};

export const fetchAllUsers = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  const {
    page,
    limit,
    search,
    searchFields = "",
    sortBy,
    order,
    ...filters
  } = req.query;
  try {
    // If the user is a coordinator, they should only be able to fetch users from their own center
    if (req.user?.type === "coordinator" && !req.user?.center) {
      return response(
        res,
        403,
        "You are not assigned to any center yet. Please contact admin.",
      );
    }

    if (req.user?.type === "coordinator" && req.user?.center) {
      if (req.query.center && req.query.center !== req.user.center.toString()) {
        return response(res, 403, "You can only view users in your own center");
      }
      req.query.center = req.user.center.toString();
    }

    const { query, sort } = buildQueryOptions<UserType>(req.query, [
      "firstName",
      "lastName",
      "address",
      "center",
      "admissionYear",
      "admissionSessionId",
      "academicYear",
      "type",
    ]);

    if (req.query.coordinatorStatus === "assigned") {
      query.emailVerified = true;
      query.deactivated = { $ne: true };
      query.center = { $ne: null };
    } else if (req.query.coordinatorStatus === "unassigned") {
      query.emailVerified = true;
      query.deactivated = { $ne: true };
      query.center = null;
    } else if (req.query.coordinatorStatus === "pending") {
      query.emailVerified = false;
    } else if (req.query.coordinatorStatus === "deactivated") {
      query.deactivated = true;
    }

    // Backward compat: also match by admissionYear for users created before admissionSessionId was added
    if (req.query.admissionSessionId) {
      const session = await AcademicSession.findById(
        req.query.admissionSessionId,
      )
        .select("startYear")
        .lean();
      if (session) {
        delete query.admissionSessionId;
        const sessionOr = [
          { admissionSessionId: req.query.admissionSessionId as string },
          { admissionYear: session.startYear },
        ];
        if (query.$or) {
          query.$and = [{ $or: query.$or }, { $or: sessionOr }];
          delete query.$or;
        } else {
          query.$or = sessionOr;
        }
      }
    }

    const effectiveSort = req.query.sortBy
      ? sort
      : { firstName: 1, lastName: 1 };

    const result = await paginateQuery(User, query, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      sort: effectiveSort,
      collation: { locale: "en", strength: 2 },
      lean: true,
      populate: "center",
    });
    const docsWithStatus = result.docs.map((entry) =>
      withCoordinatorStatus(shapeUserResponse(entry)),
    );
    return response(res, 200, "users fetched successfully", {
      ...result,
      docs: docsWithStatus,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;

    const { user, body } = req;
    const targetId = id || user?._id?.toString();

    if (!targetId) return response(res, 400, "User id is required");

    const isAdminLike = user?.type === "admin" || user?.type === "super";
    if (!isAdminLike && user?._id?.toString() !== targetId) {
      return response(res, 403, "You are not allowed to update this profile");
    }

    const updatePayload: Record<string, unknown> = { ...body };
    const userBeforeUpdate = await User.findById(targetId).lean();
    if (!userBeforeUpdate) return response(res, 404, "User does not exist");
    const previouslyCompleted = hasCompletedIntake(userBeforeUpdate);

    const modelByType = {
      user: Student,
      coordinator: Coordinator,
      admin: Admin,
      super: SuperAdmin,
    } as const;
    const Model =
      modelByType[userBeforeUpdate.type as keyof typeof modelByType] || User;

    // Mismatched role-specific fields must not be allowed to update
    const STUDENT_ONLY_FIELDS = [
      "intakeFormData",
      "intakeFormStatus",
      "intakeFormProgress",
      "intakeCompletedAt",
      "paymentStatus",
      "matricNumber",
      "departmentCode",
      "admissionYear",
      "admissionSessionId",
      "academicYear",
    ];
    const COORDINATOR_ONLY_FIELDS = [
      "coordinatorAssignedAt",
      "coordinatorUnassignedAt",
      "coordinatorUnassignedReason",
      "unassignedAt",
    ];

    if (userBeforeUpdate.type !== "user") {
      STUDENT_ONLY_FIELDS.forEach((field) => delete updatePayload[field]);
    }
    if (userBeforeUpdate.type !== "coordinator") {
      COORDINATOR_ONLY_FIELDS.forEach((field) => delete updatePayload[field]);
    }

    if (userBeforeUpdate.type === "user" && body.intakeFormData) {
      const existingIntake = userBeforeUpdate.intakeFormData || {};
      const mergedIntakeFormData = {
        ...existingIntake,
        ...body.intakeFormData,
        personalInfo: {
          ...(existingIntake as Record<string, any>).personalInfo,
          ...(body.intakeFormData as Record<string, any>).personalInfo,
        },
      };
      updatePayload.intakeFormData = mergedIntakeFormData;

      const intakeState = resolveIntakeState(mergedIntakeFormData);
      updatePayload.intakeFormProgress = intakeState.progress;
      updatePayload.intakeFormStatus = intakeState.status;
      updatePayload.intakeCompletedAt = intakeState.intakeCompletedAt;
    }
    if (Object.prototype.hasOwnProperty.call(body, "center")) {
      const changedAt = new Date();
      if (body.center) {
        updatePayload.coordinatorAssignedAt = changedAt;
        updatePayload.coordinatorUnassignedAt = null;
        updatePayload.coordinatorUnassignedReason = null;
        updatePayload.unassignedAt = null;
      } else {
        updatePayload.coordinatorUnassignedAt = changedAt;
        updatePayload.unassignedAt = changedAt;
      }
    }

    const updatedUser = await Model.findOneAndUpdate(
      { _id: targetId },
      updatePayload,
      {
        new: true,
      },
    ).lean();
    if (!updatedUser) return response(res, 404, "User does not exist");

    // If onboarding was just completed, send welcome email
    if (!previouslyCompleted && hasCompletedIntake(updatedUser)) {
      const token = signJWT({ _id: updatedUser._id });
      await mailer(
        updatedUser.email,
        "Welcome to School of Disciples – Complete Your Registration",
        {
          paymentLink: process.env.BASEURL + "/payment/" + token,
          firstName: titleCaseName(updatedUser.firstName),
          user: titleCaseName(`${updatedUser.firstName} ${updatedUser.lastName}`),
        },
        "link_to_payment",
      );
    }

    return response(
      res,
      200,
      "Profile updated",
      withCoordinatorStatus(shapeUserResponse(updatedUser)),
    );
  } catch (error) {
    next(error);
  }
};

export const deleteProfile = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;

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
  next: NextFunction,
) => {
  try {
    const { file } = req;

    if (!file) {
      return response(res, 400, "Image was not uploaded");
    }

    if (!file.mimetype.includes("image")) {
      return response(res, 400, "You are expected to upload an image");
    }

    const user = await User.findById(req?.user?._id);
    if (!user) {
      return response(res, 404, "User does not exist");
    }

    // Delete old avatar from Cloudinary if exists
    if (user?.avatar?.publicId) {
      await deleteFile(user.avatar.publicId, "image");
    }

    // Upload buffer directly to Cloudinary
    const { status, data, message } = await fileUploader(
      file.buffer,
      file.originalname,
    );

    if (!status) {
      console.error("Cloudinary upload failed:", message);
      return response(
        res,
        400,
        message || "Failed to upload image to Cloudinary",
      );
    }

    // Save avatar URL and public ID to user
    user.avatar = { publicId: data.public_id, url: data.secure_url };
    await user.save();

    return response(res, 200, "Profile picture uploaded successfully", {
      avatar: user.avatar,
    });
  } catch (error) {
    console.error("Upload profile picture error:", error);
    next(error);
  }
};

export const deactivateAccount = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = await User.findOneAndUpdate(
      { _id: req.user?._id },
      { deactivated: true },
      {
        new: true,
      },
    );
    if (!user) return response(res, 404, "User does not exist");
    return response(
      res,
      200,
      "Your account has been deactivated, kindly contact the customer care to reactivate your account",
    );
  } catch (error) {
    next(error);
  }
};
