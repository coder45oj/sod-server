import { NextFunction, Response } from "express";
import response from "../../utilities/response";
import { createToken, verifyToken } from "../token/service";
import { Coordinator, User } from "../user/model";
import { Req } from "../../types";
import mailer from "../../service/mailer";
import Token from "../token/model";
import Center from "../center/model";
import Notification from "../notification/model";
import Transaction from "../transaction/model";
import Remittance from "../remittance/model";
import ManualOrder from "../manual-order/model";
import ResultCorrection from "../academic/correction/model";
import mongoose from "mongoose";

export const inviteCoordinator = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  const { email, centerId, firstName, lastName } = req.body;

  if (!email || !centerId) {
    return response(res, 400, "Email and CenterId are required");
  }

  try {
    const center = await Center.findById(centerId);
    if (!center) return response(res, 404, "Center not found");
    if (center.manager) return response(res, 409, "Center already has a coordinator");

    const existing = await User.findOne({ email });

    // If this email already has a pending invite for a different center, block it
    if (existing && !existing.emailVerified && existing.center && existing.center.toString() !== centerId) {
      return response(res, 409, "Coordinator already has a pending invite for a different center. Rescind the previous invite first.");
    }

    // Check that no other email has a pending invite for this same center
    const pendingInvite = await User.findOne({
      type: "coordinator",
      center: centerId,
      deactivated: true,
      emailVerified: false,
      email: { $ne: email },
    });
    if (pendingInvite) return response(res, 409, "A pending invite already exists for this center. Rescind it first.");

    if (existing && existing.emailVerified) {
      return response(res, 400, "user already exists and is verified");
    }

    let invitedUser;
    if (existing) {
      invitedUser = Coordinator.hydrate(existing.toObject());
      invitedUser.type = "coordinator";
      invitedUser.center = centerId;
      invitedUser.status = "inactive";
      invitedUser.deactivated = true;
      invitedUser.coordinatorAssignedAt = new Date();
      invitedUser.coordinatorUnassignedAt = null;
      invitedUser.coordinatorUnassignedReason = null;
      invitedUser.unassignedAt = null;
      invitedUser.firstName = firstName || invitedUser.firstName;
      invitedUser.lastName = lastName || invitedUser.lastName;
      await invitedUser.save();
    } else {
      invitedUser = await Coordinator.create({
        email,
        firstName,
        lastName,
        center: centerId,
        status: "inactive",
        deactivated: true,
        coordinatorAssignedAt: new Date(),
        coordinatorUnassignedAt: null,
        coordinatorUnassignedReason: null,
        unassignedAt: null,
      });
    }
    const inviteExpiryHours = 24 * 7;
    const token = await createToken(
      invitedUser,
      "acceptInvite",
      inviteExpiryHours,
    );
    if (!token.status) return response(res, 400, token.message);
    await mailer(
      email,
      "You are invited to be a coordinator",
      {
        data: `${process.env.BASEURL}/accept-invite?token=${token.data}&email=${encodeURIComponent(email)}&firstName=${encodeURIComponent(firstName || "")}&lastName=${encodeURIComponent(lastName || "")}`,
        expiresIn: "7 days",
        firstName,
        lastName,
      },
      "coordinator_invite",
    );
    response(res, 200, "Invite sent successfully");
  } catch (err) {
    next(err);
  }
};

export const deleteInvite = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  const { id } = req.params;

  try {
    const user = await User.findById(id);

    if (!user) {
      return response(res, 404, "Invite not found");
    }

    if (user.emailVerified) {
      return response(res, 400, "Cannot delete a verified user");
    }

    if (user.type !== "coordinator") {
      return response(res, 400, "Only coordinator invites can be deleted");
    }

    // Delete associated tokens
    await Token.deleteMany({ user: user._id, type: "acceptInvite" });

    // Delete the user record
    await User.findByIdAndDelete(id);

    response(res, 200, "Invite deleted successfully");
  } catch (err) {
    next(err);
  }
};

export const acceptInvite = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  const { token } = req.params;
  const { firstName, lastName, email, password } = req.body;

  try {
    const foundToken = await verifyToken(token, email, "acceptInvite", null, true);

    if (!foundToken.data) {
      if (foundToken.message === "Expired Token") {
        return response(
          res,
          410,
          "This invite has expired. Please contact admin to resend your invite.",
        );
      }
      return response(res, 400, foundToken.message);
    }
    const user = await User.findOne({ _id: foundToken.data._id });
    if (!user) return response(res, 400, "Invalid or expired token");

    const session = await mongoose.startSession();

    try {
      await session.withTransaction(async () => {
        const assignedCenter = await Center.findById(user.center).session(session);
        if (assignedCenter && assignedCenter.manager && assignedCenter.manager.toString() !== user._id.toString()) {
          const err = new Error("Center already has a different coordinator");
          (err as any).statusCode = 409;
          throw err;
        }
        if (assignedCenter) {
          assignedCenter.manager = user._id as any;
          await assignedCenter.save({ session });
        }

        user.firstName = firstName;
        user.lastName = lastName;
        user.password = password;
        user.emailVerified = true;
        user.status = "active";
        user.deactivated = false;
        user.coordinatorAssignedAt = user.coordinatorAssignedAt || new Date();
        user.coordinatorUnassignedAt = null;
        user.coordinatorUnassignedReason = null;
        user.unassignedAt = null;

        await user.save({ session });

        await Token.deleteMany({ user: user._id, type: "acceptInvite" }).session(session);
      });

      response(res, 200, "Invite accepted. Account setup is complete");
    } catch (err: any) {
      const statusCode = err?.statusCode || 400;
      return response(res, statusCode, err.message || "Failed to accept invite");
    } finally {
      session.endSession();
    }
  } catch (err) {
    next(err);
  }
};

export const updateCoordinatorAssignment = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  const session = await mongoose.startSession();
  try {
    const { id } = req.params;
    const { centerId, reason } = req.body as {
      centerId?: string | null;
      reason?: string;
    };

    if (centerId === undefined) {
      return response(res, 400, "centerId is required");
    }

    const user = await User.findById(id).session(session);
    if (!user) return response(res, 404, "User not found");
    if (user.type !== "coordinator") {
      return response(res, 400, "Only coordinators can be assigned to centers");
    }

    const now = new Date();
    const currentCenterId = user.center ? user.center.toString() : null;
    const nextCenterId = centerId ? centerId.toString() : null;

    if (currentCenterId === nextCenterId) {
      return response(res, 200, "Coordinator assignment unchanged", {
        user,
      });
    }

    await session.withTransaction(async () => {
      if (nextCenterId) {
        const targetCenter =
          await Center.findById(nextCenterId).session(session);
        if (!targetCenter) {
          throw new Error("center not found");
        }

        const targetManagerId = targetCenter.manager?.toString();
        if (targetManagerId && targetManagerId !== user._id.toString()) {
          const conflict = new Error("center already has a coordinator");
          (conflict as Error & { statusCode?: number }).statusCode = 409;
          throw conflict;
        }

        if (currentCenterId && currentCenterId !== nextCenterId) {
          const previousCenter =
            await Center.findById(currentCenterId).session(session);
          if (
            previousCenter &&
            previousCenter.manager?.toString() === user._id.toString()
          ) {
            previousCenter.manager = null as unknown as mongoose.Types.ObjectId;
            await previousCenter.save({ session });
          }
        }

        targetCenter.manager = user._id as unknown as mongoose.Types.ObjectId;
        await targetCenter.save({ session });

        user.center = targetCenter._id;
        user.status = "active";
        user.deactivated = false;
        user.coordinatorAssignedAt = now;
        user.coordinatorUnassignedAt = null;
        user.coordinatorUnassignedReason = null;
        user.unassignedAt = null;
      } else {
        if (currentCenterId) {
          const previousCenter =
            await Center.findById(currentCenterId).session(session);
          if (
            previousCenter &&
            previousCenter.manager?.toString() === user._id.toString()
          ) {
            previousCenter.manager = null as unknown as mongoose.Types.ObjectId;
            await previousCenter.save({ session });
          }
        }

        user.center = null as unknown as mongoose.Schema.Types.ObjectId;
        user.coordinatorUnassignedAt = now;
        user.coordinatorUnassignedReason = reason || null;
        user.unassignedAt = now;
      }

      await user.save({ session });
    });

    const updatedUser = await User.findById(user._id).populate("center").lean();
    return response(res, 200, "Coordinator assignment updated", {
      user: updatedUser,
    });
  } catch (err: any) {
    const statusCode = err?.statusCode || 400;
    if (err?.message === "center not found") {
      return response(res, 404, "Center not found");
    }
    if (err?.message === "center already has a coordinator") {
      return response(res, 409, "Center already has a coordinator");
    }
    if (err?.message) {
      return response(res, statusCode, err.message);
    }
    next(err);
  } finally {
    session.endSession();
  }
};

export const updateCoordinatorDeactivation = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    const { deactivated } = req.body as { deactivated?: boolean };

    if (typeof deactivated !== "boolean") {
      return response(res, 400, "deactivated is required");
    }

    const user = await User.findById(id);
    if (!user) return response(res, 404, "User not found");

    user.deactivated = deactivated;
    user.status = deactivated ? "inactive" : "active";
    await user.save();

    const updatedUser = await User.findById(user._id).populate("center").lean();
    return response(res, 200, "Coordinator deactivation updated", {
      user: updatedUser,
    });
  } catch (err) {
    next(err);
  }
};

export const adminDeleteUser = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    const adminId = req.user?._id;

    if (!adminId) return response(res, 401, "Unauthorized");

    if (id === adminId.toString()) {
      return response(res, 400, "You cannot delete yourself");
    }

    const user = await User.findById(id);
    if (!user) return response(res, 404, "User not found");

    if (user.type === "admin" || user.type === "super") {
      return response(res, 403, "Cannot delete an admin user");
    }

    // Delete tokens and notifications
    await Token.deleteMany({ user: user._id });
    await Notification.deleteMany({ recipient: user._id });

    if (user.type === "coordinator") {
      // Nullify center manager if this coordinator manages one
      await Center.updateMany(
        { manager: user._id },
        { $set: { manager: null } },
      );
      // Nullify audit trail references
      await Transaction.updateMany(
        { confirmedBy: user._id },
        { $set: { confirmedBy: null } },
      );
      await Remittance.updateMany(
        { confirmedBy: user._id },
        { $set: { confirmedBy: null } },
      );
      await ManualOrder.updateMany(
        { confirmedBy: user._id },
        { $set: { confirmedBy: null } },
      );
      await ResultCorrection.updateMany(
        { resolvedBy: user._id },
        { $set: { resolvedBy: null } },
      );
    }

    await User.findByIdAndDelete(id);

    return response(res, 200, "User deleted successfully");
  } catch (err) {
    next(err);
  }
};
