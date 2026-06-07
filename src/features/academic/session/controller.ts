import { Req } from "../../../types";
import response from "../../../utilities/response";
import { AcademicSession, AcademicYear } from "./model";
import Registration from "../../registration/model";
import { NextFunction, Response } from "express";

export const getSessions = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const sessions = await AcademicSession.find().sort({ startYear: -1 }).lean();
    response(res, 200, "Sessions fetched", sessions);
  } catch (err) {
    next(err);
  }
};

export const createSession = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { name, startYear, endYear, isCurrent } = req.body;

    const existing = await AcademicSession.findOne({ name }).lean();
    if (existing) {
      return response(res, 409, `A session named "${name}" already exists`);
    }

    if (isCurrent) {
      await AcademicSession.updateMany({}, { isCurrent: false });
    }
    const session = await AcademicSession.create({ name, startYear, endYear, isCurrent });

    // Close any currently open registration windows for other sessions immediately
    const now = new Date();
    await Registration.updateMany(
      {
        sessionId: { $ne: session._id },
        startDate: { $lte: now },
        endDate: { $gte: now },
      },
      { endDate: now },
    );

    const years = Array.from({ length: 10 }, (_, i) => ({
      sessionId: session._id,
      name: `Year ${i + 1}`,
      number: i + 1,
      isCurrent: i === 0,
    }));
    await AcademicYear.create(years);

    response(res, 201, "Session created", session);
  } catch (err) {
    next(err);
  }
};

export const updateSession = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { name, startYear, endYear, isCurrent } = req.body;

    const existing = await AcademicSession.findOne({ name, _id: { $ne: req.params.id } }).lean();
    if (existing) {
      return response(res, 409, `A session named "${name}" already exists`);
    }

    if (isCurrent) {
      await AcademicSession.updateMany({}, { isCurrent: false });
    }
    const updated = await AcademicSession.findByIdAndUpdate(
      req.params.id,
      { name, startYear, endYear, isCurrent },
      { new: true },
    );
    if (!updated) return response(res, 404, "Session not found");
    response(res, 200, "Session updated", updated);
  } catch (err) {
    next(err);
  }
};

export const deleteSession = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const deleted = await AcademicSession.findByIdAndDelete(req.params.id);
    if (!deleted) return response(res, 404, "Session not found");

    // If the deleted session was current, fall back to the most recent remaining
    if (deleted.isCurrent) {
      const nextCurrent = await AcademicSession.findOne()
        .sort({ startYear: -1 })
        .lean();
      if (nextCurrent) {
        await AcademicSession.updateOne({ _id: nextCurrent._id }, { isCurrent: true });
      }
    }

    response(res, 200, "Session deleted");
  } catch (err) {
    next(err);
  }
};

export const getYears = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const filter: any = {};
    if (req.query.sessionId) filter.sessionId = req.query.sessionId;
    const years = await AcademicYear.find(filter)
      .populate("sessionId", "name")
      .sort({ number: 1 })
      .lean();
    response(res, 200, "Years fetched", years);
  } catch (err) {
    next(err);
  }
};

export const createYear = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { sessionId, name, number, isCurrent } = req.body;
    if (isCurrent) {
      await AcademicYear.updateMany({}, { isCurrent: false });
    }
    const year = await AcademicYear.create({ sessionId, name, number, isCurrent });
    response(res, 201, "Year created", year);
  } catch (err) {
    next(err);
  }
};

export const updateYear = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { name, number, isCurrent } = req.body;
    if (isCurrent) {
      await AcademicYear.updateMany({}, { isCurrent: false });
    }
    const updated = await AcademicYear.findByIdAndUpdate(
      req.params.id,
      { name, number, isCurrent },
      { new: true },
    );
    if (!updated) return response(res, 404, "Year not found");
    response(res, 200, "Year updated", updated);
  } catch (err) {
    next(err);
  }
};

export const deleteYear = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const deleted = await AcademicYear.findByIdAndDelete(req.params.id);
    if (!deleted) return response(res, 404, "Year not found");
    response(res, 200, "Year deleted");
  } catch (err) {
    next(err);
  }
};