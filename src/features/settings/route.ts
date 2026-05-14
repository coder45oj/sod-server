import { Router } from "express";
import authenticator from "../../middleware/authenticator";
import adminOnly from "../../middleware/adminOnly";
import { getSettings, updateSettings } from "./controller";

const router = Router();

router.route("/")
    .get(authenticator, getSettings)
    .patch(authenticator, adminOnly, updateSettings);

export default router;
