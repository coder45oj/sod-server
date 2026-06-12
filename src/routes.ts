import { Router } from "express";

import authRouter from "./features/auth/route";
import userRouter from "./features/user/route";
import paymentRouter from "./features/payment/route";
import centerRouter from "./features/center/route";
import adminRouter from "./features/admin/route";
import registrationRouter from "./features/registration/route";
import settingsRouter from "./features/settings/route";
import remittanceRouter from "./features/remittance/route";
import notificationRouter from "./features/notification/route";
import manualOrderRouter from "./features/manual-order/route";
import transactionRouter from "./features/transaction/route";
import academicRouter from "./features/academic/route";
import financialRouter from "./features/financial/report/route";

const router = Router();

router.use("/auth", authRouter);
router.use("/user", userRouter);
router.use("/payment", paymentRouter);
router.use("/center", centerRouter);
router.use("/admin", adminRouter);
router.use("/registration", registrationRouter);
router.use("/settings", settingsRouter);
router.use("/remittance", remittanceRouter);
router.use("/notification", notificationRouter);
router.use("/manual-order", manualOrderRouter);
router.use("/transaction", transactionRouter);
router.use("/academic", academicRouter);
router.use("/financial/reports", financialRouter);

export default router;


