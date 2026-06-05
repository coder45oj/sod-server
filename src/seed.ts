// import mongoose from "mongoose";
// import { config } from "dotenv";
// config();
//
// import connectDB from "./config/connectDB";
// import Center from "./features/center/model";
// import { User, Student, Coordinator } from "./features/user/model";
// import Payment from "./features/payment/model";
// import Remittance from "./features/remittance/model";
//
// const firstNames = ["James", "John", "Robert", "Michael", "William", "Mary", "Patricia", "Jennifer", "Linda", "Elizabeth"];
// const lastNames = ["Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis", "Rodriguez", "Martinez"];
//
// const randomElement = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
// const randomNumber = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
// const randomString = (length: number) => Math.random().toString(36).substring(2, 2 + length);
//
// const runSeed = async () => {
//   try {
//     await connectDB();
//     console.log("Connected to DB...");
//
//     // 1. Create Centers
//     console.log("Creating 5 Centers...");
//     const centers = [];
//     for (let i = 1; i <= 5; i++) {
//       const center = await Center.create({
//         name: `Mock Center ${i}`,
//         address: `${randomNumber(100, 999)} Mock St`,
//         city: "Mockville",
//         state: "Mock State",
//         country: "USA"
//       });
//       centers.push(center);
//     }
//
//     // 2. Create Coordinators
//     console.log("Creating 5 Coordinators...");
//     const coordinators = [];
//     for (let i = 0; i < 5; i++) {
//       const coord = await Coordinator.create({
//         firstName: randomElement(firstNames),
//         lastName: randomElement(lastNames),
//         email: `coordinator${i}@example.com`,
//         password: "password123", // Pre-save hook hashes it
//         status: "active",
//         center: centers[i]._id,
//         emailVerified: true
//       });
//       coordinators.push(coord);
//     }
//
//     // 3. Create Students
//     console.log("Creating 20 Students...");
//     const students = [];
//     for (let i = 0; i < 20; i++) {
//       const student = await Student.create({
//         firstName: randomElement(firstNames),
//         lastName: randomElement(lastNames),
//         email: `student${i}@example.com`,
//         password: "password123",
//         status: "active",
//         center: randomElement(centers)._id,
//         emailVerified: true,
//         admissionYear: new Date().getFullYear(),
//         paymentStatus: randomElement(["paid", "pending"])
//       });
//       students.push(student);
//     }
//
//     // 4. Create Payments
//     console.log("Creating 100 Payments...");
//     for (let i = 0; i < 100; i++) {
//       const student = randomElement(students);
//       // Give it a random date in the past 6 months
//       const createdAt = new Date();
//       createdAt.setDate(createdAt.getDate() - randomNumber(1, 180));
//
//       await Payment.create({
//         studentId: student._id,
//         stripeSessionId: `cs_test_${randomString(20)}`,
//         amount: randomNumber(1000, 5000), // $10 to $50
//         currency: "usd",
//         description: randomElement(["Registration Fee", "Manuals", "Custom Fee"]),
//         paymentType: randomElement(["registration", "manuals", "custom"]),
//         status: randomElement(["paid", "pending", "failed"]),
//         createdAt,
//         updatedAt: createdAt,
//         paidAt: createdAt // Just mock it same as createdAt
//       });
//     }
//
//     // 5. Create Remittances
//     console.log("Creating 50 Remittances...");
//     for (let i = 0; i < 50; i++) {
//       const coord = randomElement(coordinators);
//       const createdAt = new Date();
//       createdAt.setDate(createdAt.getDate() - randomNumber(1, 180));
//
//       await Remittance.create({
//         coordinatorId: coord._id,
//         centerId: coord.center,
//         amount: randomNumber(5000, 20000), // $50 to $200
//         method: randomElement(["stripe", "zelle"]),
//         status: randomElement(["paid", "pending_confirmation", "rejected"]),
//         description: `Mock School Fees - ${createdAt.toLocaleString('default', { month: 'short' })}`,
//         stripeSessionId: `cs_test_${randomString(20)}`,
//         createdAt,
//         updatedAt: createdAt,
//         confirmedAt: createdAt
//       });
//     }
//
//     console.log("Seeding complete!");
//     process.exit(0);
//   } catch (error) {
//     console.error("Error during seeding:", error);
//     process.exit(1);
//   }
// };
//
// runSeed();

// Admin
// src/scripts/seed-admin.ts

import connectDB from "./config/connectDB";
import dotenv from "dotenv";

import { User } from "./features/user/model";

dotenv.config();

async function seedAdmin() {
  try {
    await connectDB();

    console.log("Connected to database");

    // Check if admin already exists
    const existingAdmin = await User.findOne({
      email: "admin@sod.com",
    });

    if (existingAdmin) {
      console.log("Admin already exists");
      process.exit(0);
    }

    await User.create({
      firstName: "Super",
      lastName: "Admin",
      email: "admin@sod.com",
      password: "test1234",
      type: "admin",
      emailVerified: true,
    });

    console.log("Admin created successfully");

    process.exit(0);
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
}

seedAdmin();
