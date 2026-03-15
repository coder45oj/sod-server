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
    const { startDate, endDate, label } = req.body;

    if (new Date(startDate) >= new Date(endDate)) {
      return response(res, 400, "Start date must be before end date");
    }

    const registration = await Registration.create({
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      label,
      createdBy: req.user?._id,
    });

    return response(
      res,
      201,
      "Registration window created successfully",
      registration,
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
    const registration = await Registration.findOne({})
      .sort({ createdAt: -1 })
      .populate("createdBy", "firstName lastName email")
      .lean();

    if (!registration)
      return response(res, 404, "No registration window has been configured");

    return response(
      res,
      200,
      "Registration window retrieved successfully",
      registration,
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
      ["label", "startDate", "endDate"],
    );

    const result = await paginateQuery(Registration, query, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      sort,
      populate: "createdBy",
      lean: true,
    });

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
    const { startDate, endDate, label } = req.body;

    if (new Date(startDate) >= new Date(endDate)) {
      return response(res, 400, "Start date must be before end date");
    }

    const registration = await Registration.findByIdAndUpdate(
      id,
      {
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        label,
      },
      { new: true },
    );

    if (!registration)
      return response(res, 404, "Registration window not found");

    return response(
      res,
      200,
      "Registration window updated successfully",
      registration,
    );
  } catch (error) {
    next(error);
  }
};
