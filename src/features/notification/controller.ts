import { NextFunction, Response } from "express";
import { Req } from "../../types";
import response from "../../utilities/response";
import {
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "./service";

export const getNotificationsHandler = async (
  req: Req,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?._id;
    const userRole = req.user?.type;

    if (!userId || !userRole) {
      return response(res, 401, "Unauthorized");
    }

    const notifications = await getUserNotifications(userId.toString(), userRole);
    return response(res, 200, "Notifications fetched successfully", notifications);
  } catch (error) {
    next(error);
  }
};

export const markAsReadHandler = async (
  req: Req,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?._id;
    const userRole = req.user?.type;
    const { id } = req.params;

    if (!userId || !userRole) {
      return response(res, 401, "Unauthorized");
    }

    const notification = await markNotificationAsRead(id, userId.toString(), userRole);
    if (!notification) {
      return response(res, 404, "Notification not found or access denied");
    }

    return response(res, 200, "Notification marked as read", notification);
  } catch (error) {
    next(error);
  }
};

export const markAllAsReadHandler = async (
  req: Req,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?._id;
    const userRole = req.user?.type;

    if (!userId || !userRole) {
      return response(res, 401, "Unauthorized");
    }

    await markAllNotificationsAsRead(userId.toString(), userRole);
    return response(res, 200, "All notifications marked as read");
  } catch (error) {
    next(error);
  }
};
