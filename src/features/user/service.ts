import { User, UserType } from "./model";
import { serviceReturnType } from "../../types";
import Registration from "../registration/model";

const resolveAdmissionYear = async () => {
  try {
    const now = new Date();
    let win = await Registration.findOne({
      startDate: { $lte: now },
      endDate: { $gte: now },
    })
      .sort({ createdAt: -1 })
      .lean();

    if (!win) {
      win = await Registration.findOne({}).sort({ createdAt: -1 }).lean();
    }

    return win
      ? new Date(win.startDate).getFullYear()
      : new Date().getFullYear();
  } catch {
    return new Date().getFullYear();
  }
};

export const createUser = async (
  userDetails: Partial<UserType>,
): Promise<serviceReturnType> => {
  try {
    const admissionYear =
      userDetails.admissionYear ?? (await resolveAdmissionYear());

    const user = await User.create({
      ...userDetails,
      admissionYear,
    });
    return { status: true, message: "User created", data: user as UserType };
  } catch (error: any) {
    return { status: false, message: error.message, data: error };
  }
};
