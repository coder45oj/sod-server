import { User } from "../features/user/model";
import connectDB from "../config/connectDB";

const cleanup = async () => {
  try {
    console.log("Connecting to database...");
    await connectDB();
    console.log("Successfully connected to database. Starting cleanup...");

    // 1. Clean up Student Documents (role: "user")
    console.log("Scrubbing student documents (removing root-level address, state, birthday, age, gender, and coordinator fields)...");
    const studentRes = await User.updateMany(
      { type: "user" },
      {
        $unset: {
          address: "",
          state: "",
          age: "",
          birthday: "",
          gender: "",
          coordinatorAssignedAt: "",
          coordinatorUnassignedAt: "",
          coordinatorUnassignedReason: "",
          unassignedAt: "",
        },
      }
    );
    console.log(`Successfully scrubbed ${studentRes.modifiedCount} Student documents.`);

    // 2. Clean up Coordinator Documents (role: "coordinator")
    console.log("Scrubbing coordinator documents (removing root-level age, gender, and student fields)...");
    const coordRes = await User.updateMany(
      { type: "coordinator" },
      {
        $unset: {
          age: "",
          gender: "",
          intakeFormData: "",
          intakeFormStatus: "",
          intakeFormProgress: "",
          intakeCompletedAt: "",
          paymentStatus: "",
          matricNumber: "",
          admissionYear: "",
          departmentCode: "",
        },
      }
    );
    console.log(`Successfully scrubbed ${coordRes.modifiedCount} Coordinator documents.`);

    // 3. Clean up Admin & SuperAdmin Documents (role: "admin", "super")
    console.log("Scrubbing admin documents (removing all physical root fields, student fields, and coordinator fields)...");
    const adminRes = await User.updateMany(
      { type: { $in: ["admin", "super"] } },
      {
        $unset: {
          address: "",
          state: "",
          age: "",
          birthday: "",
          gender: "",
          coordinatorAssignedAt: "",
          coordinatorUnassignedAt: "",
          coordinatorUnassignedReason: "",
          unassignedAt: "",
          intakeFormData: "",
          intakeFormStatus: "",
          intakeFormProgress: "",
          intakeCompletedAt: "",
          paymentStatus: "",
          matricNumber: "",
          admissionYear: "",
          departmentCode: "",
        },
      }
    );
    console.log(`Successfully scrubbed ${adminRes.modifiedCount} Admin/SuperAdmin documents.`);

    console.log("Database cleanup successfully completed!");
    process.exit(0);
  } catch (error) {
    console.error("Cleanup migration failed with error:", error);
    process.exit(1);
  }
};

cleanup();
