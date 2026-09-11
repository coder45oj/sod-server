import connectDB from "../config/connectDB";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { User } from "../features/user/model";
import Center from "../features/center/model";
import { AcademicSession, AcademicYear } from "../features/academic/session/model";
import Remittance from "../features/remittance/model";
import ManualOrder from "../features/manual-order/model";
import Transaction, {
  TransactionType,
  PaymentMethod,
  TransactionStatus,
} from "../features/transaction/model";
import StudentResult from "../features/academic/results/model";
import Registration from "../features/registration/model";

const SEED_MARKER = "[SEED]";
const ids: string[] = [];

async function main() {
  await connectDB();

  const center = await Center.findOne({ name: "Test" }).lean();
  const session = await AcademicSession.findOne({ isCurrent: true }).lean();
  const coordinator = await User.findOne({ type: "coordinator" }).lean();
  const admin = await User.findOne({ type: "admin" }).lean();
  const years = await AcademicYear.find().lean();

  if (!center || !session || !coordinator || !admin || years.length === 0) {
    console.error("Missing prerequisite data", {
      center: !!center,
      session: !!session,
      coordinator: !!coordinator,
      admin: !!admin,
      years: years.length,
    });
    process.exit(1);
  }

  const centerId = center._id;
  const sessionId = session._id;
  const coordId = coordinator._id;
  const adminId = admin._id;
  const yearIds = years.map((y: any) => y._id);

  const createdAt = (daysAgo: number) =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

  console.log("Cleaning up previous seed data...");
  const oldSeedStudents = await User.find({
    $or: [
      { firstName: "Seed" },
      { email: { $regex: /\[SEED\]/i } },
      { matricNumber: { $regex: /^SEED\//i } },
    ],
  }).select("_id").lean();

  const oldStudentIds = oldSeedStudents.map((s: any) => s._id);
  if (oldStudentIds.length > 0) {
    await StudentResult.deleteMany({ studentId: { $in: oldStudentIds } });
    await User.deleteMany({ _id: { $in: oldStudentIds } });
  }
  await ManualOrder.deleteMany({ mailingAddress: { $regex: /\[SEED\]/i } });
  await Remittance.deleteMany({ description: { $regex: /\[SEED\]/i } });
  await Transaction.deleteMany({ description: { $regex: /\[SEED\]/i } });

  const seedIdsFile = path.join(__dirname, ".seed-ids.json");
  if (fs.existsSync(seedIdsFile)) {
    try {
      const prevIds: string[] = JSON.parse(fs.readFileSync(seedIdsFile, "utf-8"));
      await Registration.deleteMany({ _id: { $in: prevIds } });
    } catch {}
  }

  // ── Students (for My Students + results) ────────────────────────────────
  const students: any[] = [];
  const studentCount = 25;
  for (let i = 0; i < studentCount; i++) {
    const student = await User.create({
      firstName: `Seed`,
      lastName: `Student${i + 1}`,
      email: `${SEED_MARKER}student${i + 1}@example.com`,
      phone: `+1${String(5550000000 + i)}`,
      password: "password123",
      emailVerified: true,
      type: "user",
      center: centerId,
      status: "active",
      admissionYear: 2025,
      admissionSessionId: sessionId,
      matricNumber: `SEED/TST/M/2025/${String(i + 1).padStart(4, "0")}`,
    });
    students.push(student);
    ids.push(student._id.toString());
  }

  // ── Manual orders (for Manual Orders admin page) ─────────────────────────
  const orderStatuses = [
    "pending_payment",
    "pending_confirmation",
    "paid",
    "rejected",
    "processing",
    "completed",
  ];
  for (let i = 0; i < 40; i++) {
    const qty = (i % 5) + 1;
    const unit = 7500;
    const status = orderStatuses[i % orderStatuses.length];
    const order = await ManualOrder.create({
      coordinatorId: coordId,
      coordinatorEmail: coordinator.email,
      coordinatorName: `${coordinator.firstName} ${coordinator.lastName}`,
      centerId,
      centerName: center.name,
      zone: "Zone 1",
      phone: "+1555000111",
      zonalRegionalCoordinatorName: "Seed Zonal Coord",
      quantity: qty,
      unitPrice: unit,
      amount: qty * unit,
      mailingAddress: `${SEED_MARKER} 123 Seed St, Test City`,
      paymentMethod: i % 2 === 0 ? PaymentMethod.STRIPE : PaymentMethod.ZELLE,
      status,
      sessionId,
      createdAt: createdAt(120 - i),
      updatedAt: createdAt(120 - i),
    });
    ids.push(order._id.toString());
  }

  // ── Remittances (for Credit Admin page) ──────────────────────────────────
  const remitStatuses = ["paid", "pending_confirmation", "rejected"];
  for (let i = 0; i < 55; i++) {
    const status = remitStatuses[i % remitStatuses.length];
    const remit = await Remittance.create({
      coordinatorId: coordId,
      centerId,
      amount: 10000 + (i % 8) * 5000,
      method: i % 2 === 0 ? "stripe" : "zelle",
      status,
      description: `${SEED_MARKER} School fees remittance ${i + 1}`,
      sessionId,
      createdAt: createdAt(200 - i),
      updatedAt: createdAt(200 - i),
      confirmedAt: status === "paid" ? createdAt(200 - i) : undefined,
    });
    ids.push(remit._id.toString());
  }

  // ── Pending transactions (for Approvals page, limit 100) ────────────────
  for (let i = 0; i < 105; i++) {
    const tx = await Transaction.create({
      type: TransactionType.REMITTANCE,
      amount: 15000 + (i % 10) * 2500,
      method: i % 2 === 0 ? PaymentMethod.STRIPE : PaymentMethod.ZELLE,
      status: TransactionStatus.PENDING,
      createdBy: coordId,
      center: centerId,
      description: `${SEED_MARKER} Pending remittance ${i + 1}`,
      sessionId,
      createdAt: createdAt(90 - i % 90),
      updatedAt: createdAt(90 - i % 90),
    });
    ids.push(tx._id.toString());
  }

  // ── Student results (for Results list pagination, 10/page) ──────────────
  for (let i = 0; i < 25; i++) {
    const yearScores = yearIds.map((yearId, yi) => ({
      yearId,
      score: 55 + ((i + yi) % 40),
    }));
    const totalScore = yearScores.reduce((sum, s) => sum + s.score, 0);
    const result = await StudentResult.create({
      studentId: students[i]._id,
      centerId,
      sessionId,
      yearScores,
      totalScore,
      average: totalScore / yearScores.length,
      status: i % 3 === 0 ? "draft" : "published",
      createdAt: createdAt(80 - i),
      updatedAt: createdAt(80 - i),
    });
    ids.push(result._id.toString());
  }

  // ── Registration windows (for Registration history page) ────────────────
  for (let i = 0; i < 25; i++) {
    const start = new Date(Date.now() + (i - 10) * 7 * 24 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000);
    const reg = await Registration.create({
      startDate: start,
      endDate: end,
      sessionId,
      createdBy: adminId,
    });
    ids.push(reg._id.toString());
  }

  console.log(`Seeded ${ids.length} documents across all tables.`);
  fs.writeFileSync(
    path.join(__dirname, ".seed-ids.json"),
    JSON.stringify(ids, null, 2),
  );
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});