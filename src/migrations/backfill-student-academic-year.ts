import connectDB from "../config/connectDB";
import Registration from "../features/registration/model";
import { User } from "../features/user/model";

const backfillStudentAcademicYear = async () => {
  try {
    console.log("Connecting to database...");
    await connectDB();
    console.log("Building academic year lookup from registration windows...");

    const windows = await Registration.find({}).populate("sessionId").sort({ startDate: 1 }).lean();

    const academicYearByStartYear = new Map<number, string>();
    windows.forEach((window: any) => {
      // Derive label from populated session name or fall back to the stored label string
      const sessionName = window.sessionId && typeof window.sessionId === "object"
        ? (window.sessionId as any).name
        : (window.label ?? "");
      academicYearByStartYear.set(
        new Date(window.startDate).getFullYear(),
        sessionName,
      );
    });

    console.log("Backfilling student academic years...");
    const students = await User.find({
      type: "user",
      $or: [{ academicYear: { $exists: false } }, { academicYear: null }],
      admissionYear: { $exists: true, $ne: null },
    }).lean();

    let updatedCount = 0;
    for (const student of students) {
      const academicYear = academicYearByStartYear.get(
        Number(student.admissionYear),
      );
      if (!academicYear) continue;

      await User.updateOne({ _id: student._id }, { $set: { academicYear } });
      updatedCount += 1;
    }

    console.log(
      `Backfilled academicYear for ${updatedCount} student document(s).`,
    );
    process.exit(0);
  } catch (error) {
    console.error("Backfill failed with error:", error);
    process.exit(1);
  }
};

backfillStudentAcademicYear();
