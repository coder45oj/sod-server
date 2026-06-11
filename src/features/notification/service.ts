import Notification, { NotificationType } from "./model";
import { getIO } from "../../socket";

export const createNotification = async (data: {
  recipient?: string | any;
  roleRecipient?: "admin" | "coordinator" | "student" | "super";
  type: NotificationType;
  transactionId?: string | any;
  transactionType?: string;
  message?: string;
}) => {
  try {
    const notification = await Notification.create(data);

    const io = getIO();
    if (data.recipient) {
      io.to(`user:${data.recipient}`).emit("notification:new", notification);
    }
    if (data.roleRecipient) {
      io.to(`role:${data.roleRecipient}`).emit("notification:new", notification);
    }

    return notification;
  } catch (error) {
    console.error("Failed to create notification:", error);
    throw error;
  }
};

export const getUserNotifications = async (userId: string, role: string) => {
  return Notification.find({
    $or: [
      { recipient: userId },
      { roleRecipient: role }
    ]
  })
    .populate({
      path: "transactionId",
      populate: [
        { path: "createdBy", select: "firstName lastName email" },
        { path: "center", select: "name" },
      ],
    })
    .sort({ createdAt: -1 });
};

export const markNotificationAsRead = async (
  notificationId: string,
  userId: string,
  userRole: string
) => {
  return Notification.findOneAndUpdate(
    {
      _id: notificationId,
      $or: [
        { recipient: userId },
        { roleRecipient: userRole }
      ]
    },
    { isRead: true },
    { new: true }
  );
};

export const markAllNotificationsAsRead = async (
  userId: string,
  userRole: string
) => {
  return Notification.updateMany(
    {
      isRead: false,
      $or: [
        { recipient: userId },
        { roleRecipient: userRole }
      ]
    },
    { isRead: true }
  );
};

export const markNotificationsByTransactionAsRead = async (transactionId: string) => {
  return Notification.updateMany(
    { transactionId, isRead: false },
    { isRead: true }
  );
};

