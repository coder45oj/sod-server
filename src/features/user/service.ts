import {
  Admin,
  Coordinator,
  Student,
  SuperAdmin,
  User,
  UserType,
} from "./model";
import { serviceReturnType } from "../../types";
import Registration from "../registration/model";
import { AcademicSession } from "../academic/session/model";

const resolveAcademicYear = async () => {
  try {
    const currentSession = await AcademicSession.findOne({ isCurrent: true }).lean();
    if (currentSession) return currentSession.name;

    const now = new Date();
    let win = await Registration.findOne({
      startDate: { $lte: now },
      endDate: { $gte: now },
    })
      .sort({ createdAt: -1 })
      .populate("sessionId");

    if (!win) {
      win = await Registration.findOne({})
        .sort({ createdAt: -1 })
        .populate("sessionId");
    }

    return win?.label;
  } catch {
    return undefined;
  }
};

const resolveAdmissionSession = async (): Promise<{
  admissionSessionId?: string;
  admissionYear: number;
}> => {
  try {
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
          admissionSessionId: populatedSession._id.toString(),
          admissionYear: populatedSession.startYear,
        };
      }
      return {
        admissionSessionId: undefined,
        admissionYear: new Date(win.startDate).getFullYear(),
      };
    }

    return { admissionSessionId: undefined, admissionYear: new Date().getFullYear() };
  } catch {
    return { admissionSessionId: undefined, admissionYear: new Date().getFullYear() };
  }
};

export const createUser = async (
  userDetails: Partial<UserType>,
): Promise<serviceReturnType> => {
  try {
    const userType =
      userDetails.type === "coordinator" ||
      userDetails.type === "admin" ||
      userDetails.type === "super"
        ? userDetails.type
        : "user";

    const resolved = await resolveAdmissionSession();
    const admissionYear =
      userDetails.admissionYear ?? resolved.admissionYear;
    const admissionSessionId =
      userDetails.admissionSessionId ??
      (userDetails.admissionYear === undefined
        ? resolved.admissionSessionId
        : undefined);
    const academicYear =
      userType === "user"
        ? (userDetails.academicYear ?? (await resolveAcademicYear()))
        : undefined;

    const modelByType = {
      user: Student,
      coordinator: Coordinator,
      admin: Admin,
      super: SuperAdmin,
    } as const;
    const Model = modelByType[userType];

    const user = await Model.create({
      ...userDetails,
      admissionYear,
      ...(admissionSessionId ? { admissionSessionId } : {}),
      ...(academicYear ? { academicYear } : {}),
    });
    return { status: true, message: "User created", data: user as UserType };
  } catch (error: any) {
    return { status: false, message: error.message, data: error };
  }
};
