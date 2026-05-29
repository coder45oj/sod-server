import { Router } from "express";
import authenticator from "../../middleware/authenticator";
import {
  getNotificationsHandler,
  markAsReadHandler,
  markAllAsReadHandler,
} from "./controller";

const router = Router();

router.get("/", authenticator, getNotificationsHandler);
router.patch("/read-all", authenticator, markAllAsReadHandler);
router.patch("/:id/read", authenticator, markAsReadHandler);

export default router;
