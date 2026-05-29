import { Schema, model, Document } from "mongoose";

export enum NotificationType {
  TRANSACTION_PENDING = "transaction_pending",
  TRANSACTION_CONFIRMED = "transaction_confirmed",
  TRANSACTION_REJECTED = "transaction_rejected",
}

export interface INotification extends Document {
  recipient?: Schema.Types.ObjectId; // User specific notification
  roleRecipient?: "admin" | "coordinator" | "student" | "super"; // Role specific (e.g. all admins)
  type: NotificationType;
  transactionId?: Schema.Types.ObjectId;
  transactionType?: string;
  isRead: boolean;
  message?: string;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    recipient: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    roleRecipient: {
      type: String,
      enum: ["admin", "coordinator", "student", "super"],
    },
    type: {
      type: String,
      enum: Object.values(NotificationType),
      required: true,
    },
    transactionId: {
      type: Schema.Types.ObjectId,
      ref: "Transaction",
    },
    transactionType: {
      type: String,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    message: {
      type: String,
    },
  },
  { timestamps: true }
);

NotificationSchema.index({ recipient: 1, isRead: 1 });
NotificationSchema.index({ roleRecipient: 1, isRead: 1 });

const Notification = model<INotification>("Notification", NotificationSchema);
export default Notification;
