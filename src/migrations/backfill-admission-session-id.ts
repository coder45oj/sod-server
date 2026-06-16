import connectDB from "../config/connectDB";
import Registration from "../features/registration/model";
import { AcademicSession } from "../features/academic/session/model";
import { User } from "../features/user/model";

const backfillAdmissionSessionId = async () => {
  try {
    console.log("Connecting to database...");
    await connectDB();
    console.log("Loading academic sessions...");

    const sessions = await AcademicSession.find({}).sort({ startYear: 1 }).lean();
    const sessionByStartYear = new Map<number, typeof sessions[0][]>();
    for (const s of sessions) {
      const arr = sessionByStartYear.get(s.startYear) || [];
      arr.push(s);
      sessionByStartYear.set(s.startYear, arr);
    }

    const windows = await Registration.find({})
      .populate("sessionId")
      .sort({ startDate: 1 })
      .lean();

    const sessionByRegWindow = new Map<string, string>();
    for (const win of windows as any[]) {
      const populatedSession = win.sessionId;
      if (populatedSession && typeof populatedSession === "object" && populatedSession._id) {
        sessionByRegWindow.set(
          populatedSession._id.toString(),
          populatedSession._id.toString(),
        );
      }
    }

    console.log("Backfilling admissionSessionId for students...");
    const students: any[] = await User.find({
      type: "user",
      $or: [
        { admissionSessionId: { $exists: false } },
        { admissionSessionId: null },
      ],
      admissionYear: { $exists: true, $ne: null },
    }).lean();

    let updatedCount = 0;
    let skippedCount = 0;

    for (const student of students) {
      const yearCandidates = sessionByStartYear.get(Number(student.admissionYear));
      if (!yearCandidates || yearCandidates.length === 0) {
        console.warn(
          `  ✗ No session found for admissionYear ${student.admissionYear} (student ${student._id})`,
        );
        skippedCount++;
        continue;
      }

      let targetSession = yearCandidates[0];
      if (yearCandidates.length > 1 && student.createdAt) {
        const studentDate = new Date(student.createdAt).getTime();
        let closestDiff = Infinity;
        for (const candidate of yearCandidates) {
          const matchingWindows = windows.filter(
            (w: any) =>
              w.sessionId &&
              typeof w.sessionId === "object" &&
              (w.sessionId as any)._id?.toString() === candidate._id.toString(),
          );
          if (matchingWindows.length > 0) {
            const windowStart = new Date(matchingWindows[0].startDate).getTime();
            const diff = Math.abs(studentDate - windowStart);
            if (diff < closestDiff) {
              closestDiff = diff;
              targetSession = candidate;
            }
          }
        }
      }

      await User.updateOne(
        { _id: student._id },
        { $set: { admissionSessionId: targetSession._id } },
      );
      updatedCount++;
    }

    console.log(
      `Backfilled admissionSessionId for ${updatedCount} student(s). Skipped ${skippedCount}.`,
    );
    process.exit(0);
  } catch (error) {
    console.error("Backfill failed with error:", error);
    process.exit(1);
  }
};

backfillAdmissionSessionId();
