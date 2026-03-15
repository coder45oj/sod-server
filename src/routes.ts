import { Router } from "express";

import authRouter from "./features/auth/route";
import userRouter from "./features/user/route";
import paymentRouter from "./features/payment/route";
import centerRouter from "./features/center/route";
import adminRouter from "./features/admin/route";
import registrationRouter from "./features/registration/route";

const router = Router();

router.use("/auth", authRouter);
router.use("/user", userRouter);
router.use("/payment", paymentRouter);
router.use("/center", centerRouter);
router.use("/admin", adminRouter);
router.use("/registration", registrationRouter);

export default router;
