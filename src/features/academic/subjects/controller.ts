import { Req } from "../../../types";
import { buildQueryOptions } from "../../../utilities/buildQueryOptions";
import { paginateQuery } from "../../../utilities/pagination";
import response from "../../../utilities/response";
import Subject, { SubjectType } from "./model";
import { NextFunction, Response } from "express";

export const getSubjects = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { query, sort } = buildQueryOptions<SubjectType>(req.query, [
      "name",
      "code",
      "creditUnit",
    ]);
    const effectiveSort = req.query.sortBy ? sort : { name: 1 };
    const result = await paginateQuery(Subject, query, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      sort: effectiveSort,
      collation: { locale: "en", strength: 2 },
      lean: true,
    });
    response(res, 200, "Subjects fetched", result);
  } catch (err) {
    next(err);
  }
};

export const createSubject = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { name, code, creditUnit, description } = req.body;
    const subject = await Subject.create({
      name,
      code: code.toUpperCase(),
      creditUnit,
      description,
    });
    response(res, 201, "Subject created", subject);
  } catch (err: any) {
    if (err.code === 11000) {
      return response(res, 409, "Subject code already exists");
    }
    next(err);
  }
};

export const updateSubject = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { name, code, creditUnit, description } = req.body;
    const update: any = {};
    if (name !== undefined) update.name = name;
    if (code !== undefined) update.code = code.toUpperCase();
    if (creditUnit !== undefined) update.creditUnit = creditUnit;
    if (description !== undefined) update.description = description;

    const updated = await Subject.findByIdAndUpdate(req.params.id, update, {
      new: true,
    });
    if (!updated) return response(res, 404, "Subject not found");
    response(res, 200, "Subject updated", updated);
  } catch (err: any) {
    if (err.code === 11000) {
      return response(res, 409, "Subject code already exists");
    }
    next(err);
  }
};

export const deleteSubject = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const deleted = await Subject.findByIdAndDelete(req.params.id);
    if (!deleted) return response(res, 404, "Subject not found");
    response(res, 200, "Subject deleted");
  } catch (err) {
    next(err);
  }
};
