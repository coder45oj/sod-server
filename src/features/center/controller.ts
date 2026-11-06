import { Req } from "../../types";
import { buildQueryOptions } from "../../utilities/buildQueryOptions";
import { paginateQuery } from "../../utilities/pagination";
import response from "../../utilities/response";
import Center, { CenterType } from "./model";
import { NextFunction, Response } from "express";

export const getAllCenters = async (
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
    const { query, sort } = buildQueryOptions<CenterType>(req.query, [
      "name",
      "shortCode",
      "region",
      "province",
      "zone",
      "zoneShortCode",
      "manager",
      "address",
      "city",
      "state",
      "postalCode",
      "country",

    ]);

    if (req.query.managerStatus === "assigned") {
      query.manager = { $ne: null };
    } else if (req.query.managerStatus === "unassigned") {
      query.manager = null;
    }

    const effectiveSort = req.query.sortBy ? sort : { name: 1 };

    const result = await paginateQuery(Center, query, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      sort: effectiveSort,
      collation: { locale: "en", strength: 2 },
      populate: "manager",
      lean: true,
    });
    response(res, 200, "centers fetched successfully", result);
  } catch (err: any) {
    next(err);
  }
};

export const getCenterById = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const center = await Center.findById(req.params.id)
      .populate("manager")
      .lean();
    if (!center) return response(res, 404, "center not found");
    response(res, 200, "center fetched successfully", center);
  } catch (err) {
    next(err);
  }
};

export const createCenter = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  const { name, shortCode, region, province, zone, zoneShortCode, address, city, state, postalCode, country, manager } =
    req.body;
  try {
    const newCenter = await Center.create({
      name,
      shortCode,
      region,
      province,
      zone,
      zoneShortCode,
      address,
      city,
      state,
      postalCode,
      country,
      manager,
    });
    response(res, 201, "center created", newCenter);
  } catch (err) {
    next(err);
  }
};

export const updateCenter = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  const { name, shortCode, region, province, zone, zoneShortCode, address, city, state, postalCode, country } =
    req.body;
  try {
    const updated = await Center.findByIdAndUpdate(
      req.params.id,
      { name, shortCode, region, province, zone, zoneShortCode, address, city, state, postalCode, country },
      { new: true },
    );
    if (!updated) return response(res, 404, "center not found");
    response(res, 200, "center updated successfully", updated);
  } catch (err) {
    next(err);
  }
};

export const deleteCenter = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const deleted = await Center.findByIdAndDelete(req.params.id);
    if (!deleted) return response(res, 404, "center not found");
    response(res, 200, "center deleted");
  } catch (err) {
    next(err);
  }
};
