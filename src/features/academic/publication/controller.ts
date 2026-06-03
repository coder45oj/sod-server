import { Req } from "../../../types";
import response from "../../../utilities/response";
import StudentResult, { ResultStatus } from "../results/model";
import ResultPublication, { PublicationStatus } from "./model";
import { NextFunction, Response } from "express";

export const submitForPublication = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { sessionId, termId } = req.body;
    const centerId = req.body.centerId || req.user?.center;

    const existing = await ResultPublication.findOne({ centerId, sessionId, termId });
    if (existing && existing.status === PublicationStatus.PENDING) {
      return response(res, 400, "Publication request already pending");
    }
    if (existing && existing.status === PublicationStatus.APPROVED) {
      return response(res, 400, "Results already published for this session/term");
    }

    const draftResults = await StudentResult.find({
      centerId,
      sessionId,
      termId,
      status: ResultStatus.DRAFT,
    });

    if (draftResults.length === 0) {
      return response(res, 400, "No draft results to submit for this session/term");
    }

    await StudentResult.updateMany(
      { centerId, sessionId, termId, status: ResultStatus.DRAFT },
      { $set: { status: ResultStatus.SUBMITTED, submittedAt: new Date() } },
    );

    if (existing && existing.status === PublicationStatus.REJECTED) {
      existing.status = PublicationStatus.PENDING;
      existing.submittedBy = req.user!._id as any;
      existing.approvedBy = undefined;
      existing.reviewedAt = undefined;
      existing.rejectionReason = undefined;
      await existing.save();
    } else {
      await ResultPublication.create({
        centerId,
        sessionId,
        termId,
        submittedBy: req.user!._id as any,
        status: PublicationStatus.PENDING,
      });
    }

    response(res, 200, "Results submitted for publication");
  } catch (err) {
    next(err);
  }
};

export const getPublications = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const filter: any = {};
    if (req.query.centerId) filter.centerId = req.query.centerId;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.sessionId) filter.sessionId = req.query.sessionId;
    if (req.query.termId) filter.termId = req.query.termId;
    if (req.user?.type === "coordinator") {
      filter.centerId = req.user.center;
    }

    const publications = await ResultPublication.find(filter)
      .populate("centerId", "name")
      .populate("sessionId", "name")
      .populate("termId", "name")
      .populate("submittedBy", "firstName lastName")
      .populate("approvedBy", "firstName lastName")
      .sort({ createdAt: -1 })
      .lean();

    response(res, 200, "Publications fetched", publications);
  } catch (err) {
    next(err);
  }
};

export const approvePublication = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const publication = await ResultPublication.findById(req.params.id);
    if (!publication) return response(res, 404, "Publication not found");
    if (publication.status !== PublicationStatus.PENDING) {
      return response(res, 400, "Publication is not pending");
    }

    publication.status = PublicationStatus.APPROVED;
    publication.approvedBy = req.user!._id as any;
    publication.reviewedAt = new Date();
    await publication.save();

    await StudentResult.updateMany(
      {
        centerId: publication.centerId,
        sessionId: publication.sessionId,
        termId: publication.termId,
        status: ResultStatus.SUBMITTED,
      },
      { $set: { status: ResultStatus.PUBLISHED, publishedAt: new Date() } },
    );

    response(res, 200, "Publication approved");
  } catch (err) {
    next(err);
  }
};

export const rejectPublication = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { rejectionReason } = req.body;
    const publication = await ResultPublication.findById(req.params.id);
    if (!publication) return response(res, 404, "Publication not found");
    if (publication.status !== PublicationStatus.PENDING) {
      return response(res, 400, "Publication is not pending");
    }

    publication.status = PublicationStatus.REJECTED;
    publication.approvedBy = req.user!._id as any;
    publication.reviewedAt = new Date();
    publication.rejectionReason = rejectionReason;
    await publication.save();

    await StudentResult.updateMany(
      {
        centerId: publication.centerId,
        sessionId: publication.sessionId,
        termId: publication.termId,
        status: ResultStatus.SUBMITTED,
      },
      { $set: { status: ResultStatus.DRAFT } },
    );

    response(res, 200, "Publication rejected, results returned to draft");
  } catch (err) {
    next(err);
  }
};

export const lockResults = async (req: Req, res: Response, next: NextFunction) => {
  try {
    const { sessionId, termId, centerId } = req.body;

    const filter: any = {
      status: ResultStatus.PUBLISHED,
    };
    if (centerId) filter.centerId = centerId;
    if (sessionId) filter.sessionId = sessionId;
    if (termId) filter.termId = termId;

    const result = await StudentResult.updateMany(filter, {
      $set: { status: ResultStatus.LOCKED, lockedAt: new Date() },
    });

    response(res, 200, `Locked ${result.modifiedCount} results`);
  } catch (err) {
    next(err);
  }
};
