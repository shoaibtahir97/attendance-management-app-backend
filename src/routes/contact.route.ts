import { Router } from "express";
import { sendMail } from "../controllers/contact.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/send").post(protect, admin, sendMail);

export default router;
