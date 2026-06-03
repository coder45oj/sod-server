import { Req } from "../../../types";
import response from "../../../utilities/response";
import { AcademicSession, AcademicTerm } from "./model";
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
    if (isCurrent) {
      await AcademicSession.updateMany({}, { isCurrent: false });
    }
    const session = await AcademicSession.create({ name, startYear, endYear, isCurrent });
    
    // Automatically add default terms: First Semester and Second Semester
    await AcademicTerm.create([
      { sessionId: session._id, name: "First Semester", isCurrent: true },
      { sessionId: session._id, name: "Second Semester", isCurrent: false },
    ]);

    response(res, 201, "Session created", session);
  } catch (err) {
    next(err);
  }
};

export const updateSession = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { name, startYear, endYear, isCurrent } = req.body;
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
    response(res, 200, "Session deleted");
  } catch (err) {
    next(err);
  }
};

export const getTerms = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const filter: any = {};
    if (req.query.sessionId) filter.sessionId = req.query.sessionId;
    const terms = await AcademicTerm.find(filter)
      .populate("sessionId", "name")
      .sort({ createdAt: 1 })
      .lean();
    response(res, 200, "Terms fetched", terms);
  } catch (err) {
    next(err);
  }
};

export const createTerm = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { sessionId, name, isCurrent } = req.body;
    if (isCurrent) {
      await AcademicTerm.updateMany({}, { isCurrent: false });
    }
    const term = await AcademicTerm.create({ sessionId, name, isCurrent });
    response(res, 201, "Term created", term);
  } catch (err) {
    next(err);
  }
};

export const updateTerm = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { name, isCurrent } = req.body;
    if (isCurrent) {
      await AcademicTerm.updateMany({}, { isCurrent: false });
    }
    const updated = await AcademicTerm.findByIdAndUpdate(
      req.params.id,
      { name, isCurrent },
      { new: true },
    );
    if (!updated) return response(res, 404, "Term not found");
    response(res, 200, "Term updated", updated);
  } catch (err) {
    next(err);
  }
};

export const deleteTerm = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const deleted = await AcademicTerm.findByIdAndDelete(req.params.id);
    if (!deleted) return response(res, 404, "Term not found");
    response(res, 200, "Term deleted");
  } catch (err) {
    next(err);
  }
};
