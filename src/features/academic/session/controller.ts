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

    const duplicateStartYear = await AcademicSession.findOne({ startYear }).lean();

    if (isCurrent) {
      await AcademicSession.updateMany({}, { isCurrent: false });
    }
    const session = await AcademicSession.create({ name, startYear, endYear, isCurrent });

    const yearDefs = [
      { name: "Year 1", number: 1 },
      { name: "Year 2", number: 2 },
      { name: "Year 3", number: 3 },
      { name: "Theory 1", number: 4 },
      { name: "Year 4", number: 5 },
      { name: "Year 5", number: 6 },
      { name: "Year 6", number: 7 },
      { name: "Theory 2", number: 8 },
      { name: "Year 7", number: 9 },
      { name: "Year 8", number: 10 },
      { name: "Year 9", number: 11 },
      { name: "Theory 3", number: 12 },
      { name: "Year 10", number: 13 },
    ];
    const years = yearDefs.map((y) => ({
      sessionId: session._id,
      ...y,
      isCurrent: y.number === 1,
    }));
    await AcademicYear.create(years);

    if (duplicateStartYear) {
      return response(res, 201, "Session created", {
        session,
        warning: `Another session "${duplicateStartYear.name}" already has start year ${startYear}. This may cause ambiguity when linking students by admission year.`,
      });
    }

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

    const duplicateStartYear = await AcademicSession.findOne({
      startYear,
      _id: { $ne: req.params.id },
    }).lean();

    if (isCurrent) {
      await AcademicSession.updateMany({}, { isCurrent: false });
    }
    const updated = await AcademicSession.findByIdAndUpdate(
      req.params.id,
      { name, startYear, endYear, isCurrent },
      { new: true },
    );
    if (!updated) return response(res, 404, "Session not found");

    if (duplicateStartYear) {
      return response(res, 200, "Session updated", {
        session: updated,
        warning: `Another session "${duplicateStartYear.name}" already has start year ${startYear}. This may cause ambiguity when linking students by admission year.`,
      });
    }

    response(res, 200, "Session updated", updated);
  } catch (err) {
    next(err);
  }
};

export const deleteSession = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const session = await AcademicSession.findById(req.params.id);
    if (!session) return response(res, 404, "Session not found");
    if (session.isCurrent) {
      return response(res, 400, "Cannot delete the current academic session. Activate another session first.");
    }

    await AcademicSession.findByIdAndDelete(req.params.id);
    response(res, 200, "Session deleted");
  } catch (err) {
    next(err);
  }
};

export const activateSession = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const session = await AcademicSession.findById(req.params.id);
    if (!session) return response(res, 404, "Session not found");

    // Unset current on all other sessions
    await AcademicSession.updateMany({ _id: { $ne: session._id } }, { isCurrent: false });
    // Mark this session as current and record activation timestamp
    session.isCurrent = true;
    session.activatedAt = session.activatedAt || new Date();
    await session.save();

    // Close any currently open registration windows for other sessions
    const now = new Date();
    await Registration.updateMany(
      {
        sessionId: { $ne: session._id },
        startDate: { $lte: now },
        endDate: { $gte: now },
      },
      { endDate: now },
    );

    response(res, 200, "Session activated", session);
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