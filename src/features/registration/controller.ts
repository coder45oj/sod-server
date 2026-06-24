import { NextFunction, Response } from "express";
import response from "../../utilities/response";
import Registration from "./model";
import { Req } from "../../types";
import { paginateQuery } from "../../utilities/pagination";
import { RegistrationWindowType } from "./model";
import { buildQueryOptions } from "../../utilities/buildQueryOptions";

export const setRegistrationWindow = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { startDate, endDate, sessionId } = req.body;

    if (new Date(startDate) >= new Date(endDate)) {
      return response(res, 400, "Start date must be before end date");
    }

    // Check if a window already exists for this session (upsert tracking)
    const existing = await Registration.findOne({ sessionId });

    // Upsert: update existing window for this session, or create one
    const now = new Date();
    let registration = await Registration.findOneAndUpdate(
      { sessionId },
      {
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        createdBy: req.user?._id,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    // Close any future/active windows for other sessions (no timestamps — updatedAt must stay frozen so sort by updatedAt returns the intended window)
    await Registration.updateMany(
      { sessionId: { $ne: sessionId }, endDate: { $gte: now } },
      { endDate: now },
      { timestamps: false },
    );

    registration = await (
      await registration.populate("sessionId")
    ).populate("createdBy", "firstName lastName email");

    return response(
      res,
      existing ? 200 : 201,
      existing
        ? "Registration window updated"
        : "Registration window created successfully",
      registration.toJSON(),
    );
  } catch (error) {
    next(error);
  }
};

export const getRegistrationWindow = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const registrationDoc = await Registration.findOne({})
      .sort({ updatedAt: -1 })
      .populate("sessionId")
      .populate("createdBy", "firstName lastName email");

    if (!registrationDoc)
      return response(res, 404, "No registration window has been configured");

    return response(
      res,
      200,
      "Registration window retrieved successfully",
      registrationDoc.toJSON(),
    );
  } catch (error) {
    next(error);
  }
};

export const getAllRegistrationWindows = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { query, sort } = buildQueryOptions<RegistrationWindowType>(
      req.query,
      ["startDate", "endDate"],
    );

    const result = await paginateQuery(Registration, query, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      sort,
      populate: ["createdBy", "sessionId"],
      lean: false,
    });

    if (result && result.docs) {
      result.docs = result.docs.map((doc: any) => doc.toJSON());
    }

    return response(
      res,
      200,
      "Registration windows retrieved successfully",
      result,
    );
  } catch (error) {
    next(error);
  }
};

export const updateRegistrationWindow = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    const { startDate, endDate, sessionId } = req.body;

    if (new Date(startDate) >= new Date(endDate)) {
      return response(res, 400, "Start date must be before end date");
    }

    const registration = await Registration.findByIdAndUpdate(
      id,
      {
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        sessionId,
      },
      { new: true },
    )
      .populate("sessionId")
      .populate("createdBy", "firstName lastName email");

    if (!registration)
      return response(res, 404, "Registration window not found");

    return response(
      res,
      200,
      "Registration window updated successfully",
      registration.toJSON(),
    );
  } catch (error) {
    next(error);
  }
};
