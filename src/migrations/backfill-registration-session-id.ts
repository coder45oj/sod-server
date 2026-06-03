/**
 * Migration: backfill-registration-session-id
 *
 * Links existing Registration documents to AcademicSession documents by matching
 * the registration's old `label` field against the session `name`.
 *
 * Matching rules (in order):
 *  1. Exact match: label === session.name
 *  2. Prefix match: label starts with session.name (e.g. "2025/2026 Academic Year" → "2025/2026")
 *
 * Run with:
 *   npx ts-node -r tsconfig-paths/register src/migrations/backfill-registration-session-id.ts
 */

import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();

import Registration from "../features/registration/model";
import { AcademicSession } from "../features/academic/session/model";

const run = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error("MONGO_URI not set in environment");

  await mongoose.connect(uri);
  console.log("Connected to MongoDB");

  const sessions = await AcademicSession.find({}).lean();
  const registrations = await Registration.find({}).lean();

  let matched = 0;
  let unmatched: string[] = [];

  for (const reg of registrations) {
    // Already migrated — skip
    if ((reg as any).sessionId) {
      console.log(`  ↳ [skip] ${reg._id} already has sessionId`);
      matched++;
      continue;
    }

    const rawLabel: string = (reg as any).label ?? "";

    const session = sessions.find(
      (s) => s.name === rawLabel || rawLabel.startsWith(s.name)
    );

    if (!session) {
      console.warn(`  ✗ No matching session for label: "${rawLabel}" (id: ${reg._id})`);
      unmatched.push(String(reg._id));
      continue;
    }

    await Registration.findByIdAndUpdate(reg._id, { sessionId: session._id });
    console.log(`  ✓ ${reg._id}: "${rawLabel}" → session "${session.name}" (${session._id})`);
    matched++;
  }

  console.log(`\nDone. Matched: ${matched}, Unmatched: ${unmatched.length}`);
  if (unmatched.length) {
    console.log("Unmatched IDs (manual review needed):", unmatched);
  }

  await mongoose.disconnect();
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
