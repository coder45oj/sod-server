import { Router } from "express";

import authRouter from "./features/auth/route";
import userRouter from "./features/user/route";
import paymentRouter from "./features/payment/route";

const router = Router();

router.use("/auth", authRouter);
router.use("/user", userRouter);
router.use("/payment", paymentRouter);

export default router;
