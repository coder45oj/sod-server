import { AcademicSession } from "../features/academic/session/model";
import Registration from "../features/registration/model";

export const resolveCurrentAcademicSession = async (): Promise<{
  sessionId?: string;
  academicYear?: string;
}> => {
  try {
    const currentSession = await AcademicSession.findOne({ isCurrent: true }).lean();
    if (currentSession) {
      return {
        sessionId: currentSession._id.toString(),
        academicYear: currentSession.name,
      };
    }

    const now = new Date();
    let win = await Registration.findOne({
      startDate: { $lte: now },
      endDate: { $gte: now },
    })
      .populate("sessionId")
      .sort({ createdAt: -1 });

    if (!win) {
      win = await Registration.findOne({})
        .populate("sessionId")
        .sort({ createdAt: -1 });
    }

    if (win) {
      const populatedSession = win.sessionId as any;
      if (populatedSession?._id) {
        return {
          sessionId: populatedSession._id.toString(),
          academicYear: populatedSession.name,
        };
      }
      return {
        sessionId: undefined,
        academicYear: win.label,
      };
    }

    return { sessionId: undefined, academicYear: undefined };
  } catch {
    return { sessionId: undefined, academicYear: undefined };
  }
};
