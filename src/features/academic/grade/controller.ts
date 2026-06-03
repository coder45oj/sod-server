import response from "../../../utilities/response";
import GradeRule from "./model";
import { Req } from "../../../types";
import { NextFunction, Response } from "express";

export const getGradeRules = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const rules = await GradeRule.find().sort({ min: 1 }).lean();
    response(res, 200, "Grade rules fetched", rules);
  } catch (err) {
    next(err);
  }
};

export const updateGradeRules = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { rules } = req.body;
    if (!Array.isArray(rules) || rules.length === 0) {
      return response(res, 400, "Rules array is required");
    }
    await GradeRule.deleteMany({});
    const created = await GradeRule.insertMany(
      rules.map((r: any) => ({
        min: r.min,
        max: r.max,
        grade: r.grade.toUpperCase(),
        remark: r.remark,
      })),
    );
    response(res, 200, "Grade rules updated", created);
  } catch (err) {
    next(err);
  }
};
