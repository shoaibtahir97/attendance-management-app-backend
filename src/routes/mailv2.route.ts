import { Router } from "express";
import { sendMailV2 } from "../controllers/mail.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/").post(protect, admin, sendMailV2);

export default router;
