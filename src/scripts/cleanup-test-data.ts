import connectDB from "../config/connectDB";
import fs from "fs";
import path from "path";
import { User } from "../features/user/model";
import Remittance from "../features/remittance/model";
import ManualOrder from "../features/manual-order/model";
import Transaction from "../features/transaction/model";
import StudentResult from "../features/academic/results/model";
import Registration from "../features/registration/model";

const SEED_MARKER = "[SEED]";

async function main() {
  await connectDB();

  const idsFile = path.join(__dirname, ".seed-ids.json");
  let ids: string[] = [];
  if (fs.existsSync(idsFile)) {
    ids = JSON.parse(fs.readFileSync(idsFile, "utf8"));
  }

  const byId = { _id: { $in: ids } };

  const results = ids.length
    ? await StudentResult.deleteMany(byId)
    : { deletedCount: 0 };
  const registrations = ids.length
    ? await Registration.deleteMany(byId)
    : { deletedCount: 0 };

  const [students, remittances, orders, txs] = await Promise.all([
    User.deleteMany({ email: { $regex: /^\[SEED\]/ } }),
    Remittance.deleteMany({ description: { $regex: /^\[SEED\]/ } }),
    ManualOrder.deleteMany({ mailingAddress: { $regex: /^\[SEED\]/ } }),
    Transaction.deleteMany({ description: { $regex: /^\[SEED\]/ } }),
  ]);

  console.log("Deleted:", {
    students: students.deletedCount,
    remittances: remittances.deletedCount,
    orders: orders.deletedCount,
    txs: txs.deletedCount,
    results: results.deletedCount,
    registrations: registrations.deletedCount,
  });

  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});