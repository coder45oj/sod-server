/**
 * Migration: fix-missing-academic-years
 *
 * This script:
 * 1. Runs the registration window backfill (linking registration windows to sessions if not already done).
 * 2. Scans all Payments, Transactions, and Student Users.
 * 3. Identifies records with missing, null, or empty `academicYear` fields.
 * 4. Resolves the correct academic year by comparing the record's creation/payment date against the start and end dates of all registration windows.
 * 5. Updates the database records.
 *
 * Run with:
 *   npx ts-node -r tsconfig-paths/register src/migrations/fix-missing-academic-years.ts
 */

import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();

import Registration from "../features/registration/model";
import { AcademicSession } from "../features/academic/session/model";
import Payment from "../features/payment/model";
import Transaction from "../features/transaction/model";
import { User } from "../features/user/model";

const run = async () => {
  const uri = process.env.MONGOOSE_URI;
  if (!uri) throw new Error("MONGOOSE_URI not set in environment");

  await mongoose.connect(uri);
  console.log("Connected to MongoDB");

  // Step 1: Link Registration Windows to Sessions
  console.log("\n--- Step 1: Linking Registration Windows to Academic Sessions ---");
  const sessions = await AcademicSession.find({}).lean();
  const registrationsRaw = await Registration.find({});

  let linkedCount = 0;
  for (const reg of registrationsRaw) {
    if (!reg.sessionId) {
      const rawLabel = (reg as any).label || "";
      const matchedSession = sessions.find(
        (s) => s.name === rawLabel || rawLabel.startsWith(s.name)
      );
      if (matchedSession) {
        reg.sessionId = matchedSession._id;
        await reg.save();
        console.log(`  ✓ Linked Registration Window "${rawLabel}" to Session "${matchedSession.name}"`);
        linkedCount++;
      } else {
        console.warn(`  ✗ Could not match Registration Window "${rawLabel}" to any Academic Session`);
      }
    }
  }
  console.log(`Linked ${linkedCount} registration windows.`);

  // Load all windows populated with sessions
  const windows = await Registration.find({}).populate("sessionId").sort({ startDate: 1 });
  console.log(`Loaded ${windows.length} registration windows:`);
  for (const win of windows) {
    console.log(`  - ID: ${win._id}, Dates: ${win.startDate.toISOString()} to ${win.endDate.toISOString()}, Label (Session name): "${win.label}"`);
  }

  const getAcademicYearForDate = (date: Date): string | undefined => {
    // 1. Try to find a window containing the date
    let win = windows.find((w) => date >= w.startDate && date <= w.endDate);
    // 2. Fall back to the most recent window before or at the date
    if (!win) {
      const pastWindows = windows.filter((w) => w.startDate <= date);
      if (pastWindows.length > 0) {
        win = pastWindows[pastWindows.length - 1];
      }
    }
    // 3. Fall back to the latest window overall if none of the above matches
    if (!win && windows.length > 0) {
      win = windows[windows.length - 1];
    }
    return win?.label;
  };

  // Step 2: Fix Payments
  console.log("\n--- Step 2: Fixing Payments ---");
  const payments = await Payment.find({
    $or: [
      { academicYear: { $exists: false } },
      { academicYear: null },
      { academicYear: "" },
      { academicYear: "Academic Year" }
    ]
  });

  console.log(`Found ${payments.length} payments with missing/invalid academicYear.`);
  let fixedPayments = 0;
  for (const p of payments) {
    const targetDate = p.paidAt || p.createdAt || new Date();
    const resolvedYear = getAcademicYearForDate(targetDate);
    if (resolvedYear) {
      p.academicYear = resolvedYear;
      await p.save();
      fixedPayments++;
    }
  }
  console.log(`Successfully fixed ${fixedPayments} payments.`);

  // Step 3: Fix Transactions
  console.log("\n--- Step 3: Fixing Transactions ---");
  const transactions = await Transaction.find({
    $or: [
      { academicYear: { $exists: false } },
      { academicYear: null },
      { academicYear: "" },
      { academicYear: "Academic Year" }
    ]
  });

  console.log(`Found ${transactions.length} transactions with missing/invalid academicYear.`);
  let fixedTransactions = 0;
  for (const t of transactions) {
    const targetDate = t.createdAt || new Date();
    const resolvedYear = getAcademicYearForDate(targetDate);
    if (resolvedYear) {
      t.academicYear = resolvedYear;
      await t.save();
      fixedTransactions++;
    }
  }
  console.log(`Successfully fixed ${fixedTransactions} transactions.`);

  // Step 4: Fix Student Users
  console.log("\n--- Step 4: Fixing Student Users ---");
  const students = await User.find({
    type: "user",
    $or: [
      { academicYear: { $exists: false } },
      { academicYear: null },
      { academicYear: "" },
      { academicYear: "Academic Year" }
    ]
  });

  console.log(`Found ${students.length} student users with missing/invalid academicYear.`);
  let fixedStudents = 0;
  for (const s of students) {
    const targetDate = (s as any).createdAt || new Date();
    const resolvedYear = getAcademicYearForDate(targetDate);
    if (resolvedYear) {
      s.academicYear = resolvedYear;
      await s.save();
      fixedStudents++;
    }
  }
  console.log(`Successfully fixed ${fixedStudents} student users.`);

  console.log("\nAll fixes complete!");
  await mongoose.disconnect();
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
