import connectDB from "../config/connectDB";
import { AcademicSession } from "../features/academic/session/model";
import Payment from "../features/payment/model";
import Transaction from "../features/transaction/model";
import Remittance from "../features/remittance/model";
import ManualOrder from "../features/manual-order/model";

const backfillSessionIds = async () => {
  try {
    console.log("Connecting to database...");
    await connectDB();

    const sessions = await AcademicSession.find({}).lean();
    const sessionByName = new Map<string, string>();
    for (const s of sessions) {
      sessionByName.set(s.name, s._id.toString());
    }

    const models: { name: string; model: any }[] = [
      { name: "Payment", model: Payment },
      { name: "Transaction", model: Transaction },
      { name: "Remittance", model: Remittance },
      { name: "ManualOrder", model: ManualOrder },
    ];

    for (const { name, model } of models) {
      console.log(`\n--- Backfilling ${name} ---`);
      const records = await model.find({
        $or: [
          { sessionId: { $exists: false } },
          { sessionId: null },
        ],
        academicYear: { $exists: true, $nin: [null, ""] },
      }).lean();

      let updatedCount = 0;
      for (const record of records) {
        const sessionId = sessionByName.get(record.academicYear as string);
        if (!sessionId) continue;

        await model.updateOne(
          { _id: record._id },
          { $set: { sessionId } },
        );
        updatedCount++;
      }

      console.log(`  Updated ${updatedCount} of ${records.length} records with missing sessionId`);
    }

    console.log("\nBackfill complete!");
    process.exit(0);
  } catch (error) {
    console.error("Backfill failed with error:", error);
    process.exit(1);
  }
};

backfillSessionIds();
