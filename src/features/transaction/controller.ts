import mongoose from "mongoose";
import { NextFunction, Response } from "express";
import { Req } from "../../types";
import response from "../../utilities/response";
import Transaction, { ITransaction, TransactionStatus, TransactionType } from "./model";
import { confirmTransaction, rejectTransaction } from "./service";
import { paginateQuery } from "../../utilities/pagination";
import { buildQueryOptions } from "../../utilities/buildQueryOptions";
import { fileUploader } from "../../middleware/file-handler";

// 1. Get Transactions
export const getTransactions = async (
  req: Req,
  res: Response,
  next: NextFunction
) => {
  try {
    const { query, sort } = buildQueryOptions<ITransaction>(req.query, [
      "amount",
      "type",
      "method",
      "status",
      "createdAt",
    ]);

    // Role-based access control
    if (req.user?.type === "coordinator") {
      query.createdBy = req.user._id;
    } else if (req.user?.type === "user") {
      query.createdBy = req.user._id;
    }

    if (req.query.status) {
      query.status = req.query.status;
    }
    if (req.query.type) {
      query.type = req.query.type;
    }
    if (req.query.method) {
      query.method = req.query.method;
    }
    if (req.query.academicYear) {
      query.academicYear = req.query.academicYear;
    }
    if (req.query.sessionId) {
      query.sessionId = req.query.sessionId;
    }

    const result = await paginateQuery(Transaction, query, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      sort: sort || { createdAt: -1 },
      populate: [
        { path: "createdBy", select: "firstName lastName email type" },
        { path: "center", select: "name" },
        { path: "confirmedBy", select: "firstName lastName" },
      ],
      lean: true,
    });

    return response(res, 200, "Transactions fetched successfully", result);
  } catch (error) {
    next(error);
  }
};

// 2. Confirm Transaction (Zelle approval)
export const confirmTransactionHandler = async (
  req: Req,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const confirmedBy = req.user?._id;

    const transaction = await confirmTransaction(id, confirmedBy?.toString());
    return response(res, 200, "Transaction confirmed successfully", transaction);
  } catch (error: any) {
    return response(res, 400, error.message || "Failed to confirm transaction");
  }
};

// 3. Reject Transaction (Zelle rejection)
export const rejectTransactionHandler = async (
  req: Req,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const transaction = await rejectTransaction(id, reason);
    return response(res, 200, "Transaction rejected successfully", transaction);
  } catch (error: any) {
    return response(res, 400, error.message || "Failed to reject transaction");
  }
};

// 4. Upload Receipt
export const uploadTransactionReceipt = async (
  req: Req,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const transaction = await Transaction.findById(id);

    if (!transaction) {
      return response(res, 404, "Transaction not found");
    }

    const isAdmin = req.user?.type === "admin" || req.user?.type === "super";
    if (!isAdmin && transaction.createdBy.toString() !== req.user?._id?.toString()) {
      return response(res, 403, "You do not have permission to update this transaction");
    }

    if (!req.file) {
      return response(res, 400, "No file uploaded");
    }

    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "application/pdf",
    ];
    if (!allowed.includes(req.file.mimetype)) {
      return response(res, 400, "Only images and PDFs are allowed");
    }

    const { status, data, message } = await fileUploader(
      req.file.buffer,
      req.file.originalname
    );

    if (!status) {
      return response(res, 400, message || "Failed to upload receipt");
    }

    const secureUrl = (data as any)?.secure_url || (data as any)?.url;
    transaction.zelleReceiptUrl = secureUrl;
    await transaction.save();

    // Also update remittance receipt url or manual order receipt url if applicable
    const Remittance = mongoose.models.Remittance;
    if (Remittance && transaction.type === TransactionType.REMITTANCE) {
      await Remittance.findOneAndUpdate(
        { coordinatorId: transaction.createdBy, amount: transaction.amount, status: "pending_confirmation" },
        { receiptImageUrl: secureUrl, receiptUrl: secureUrl }
      );
    }

    const ManualOrder = mongoose.models.ManualOrder;
    if (ManualOrder && transaction.type === TransactionType.MANUAL_ORDER) {
      const orderId = transaction.metadata instanceof Map ? transaction.metadata.get("orderId") : (transaction.metadata as any)?.orderId;
      await ManualOrder.findOneAndUpdate(
        {
          $or: [
            { _id: orderId },
            { coordinatorId: transaction.createdBy, amount: transaction.amount, status: "pending_confirmation" }
          ]
        },
        { receiptUrl: secureUrl }
      );
    }

    return response(res, 200, "Receipt uploaded successfully", transaction);
  } catch (error) {
    next(error);
  }
};
