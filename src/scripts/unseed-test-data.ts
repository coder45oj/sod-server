import connectDB from "../config/connectDB";
import fs from "fs";
import path from "path";
import { User } from "../features/user/model";
import Remittance from "../features/remittance/model";
import ManualOrder from "../features/manual-order/model";
import Transaction from "../features/transaction/model";
import StudentResult from "../features/academic/results/model";
import Registration from "../features/registration/model";

async function main() {
  await connectDB();
  console.log("Removing seeded test data...");

  const oldSeedStudents = await User.find({
    $or: [
      { firstName: "Seed" },
      { email: { $regex: /\[SEED\]/i } },
      { matricNumber: { $regex: /^SEED\//i } },
    ],
  }).select("_id").lean();

  const oldStudentIds = oldSeedStudents.map((s: any) => s._id);
  let resultsDeleted = 0;
  let studentsDeleted = 0;
  if (oldStudentIds.length > 0) {
    const rRes = await StudentResult.deleteMany({ studentId: { $in: oldStudentIds } });
    resultsDeleted = rRes.deletedCount;
    const uRes = await User.deleteMany({ _id: { $in: oldStudentIds } });
    studentsDeleted = uRes.deletedCount;
  }

  const moRes = await ManualOrder.deleteMany({ mailingAddress: { $regex: /\[SEED\]/i } });
  const remRes = await Remittance.deleteMany({ description: { $regex: /\[SEED\]/i } });
  const txRes = await Transaction.deleteMany({ description: { $regex: /\[SEED\]/i } });

  let regDeleted = 0;
  const seedIdsFile = path.join(__dirname, ".seed-ids.json");
  if (fs.existsSync(seedIdsFile)) {
    try {
      const prevIds: string[] = JSON.parse(fs.readFileSync(seedIdsFile, "utf-8"));
      const regRes = await Registration.deleteMany({ _id: { $in: prevIds } });
      regDeleted = regRes.deletedCount;
      fs.unlinkSync(seedIdsFile);
    } catch {}
  }

  console.log({
    studentsDeleted,
    resultsDeleted,
    manualOrdersDeleted: moRes.deletedCount,
    remittancesDeleted: remRes.deletedCount,
    transactionsDeleted: txRes.deletedCount,
    registrationsDeleted: regDeleted,
  });

  console.log("Unseed complete.");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
