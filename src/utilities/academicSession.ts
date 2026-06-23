import { AcademicSession } from "../features/academic/session/model";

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

    return { sessionId: undefined, academicYear: undefined };
  } catch {
    return { sessionId: undefined, academicYear: undefined };
  }
};
