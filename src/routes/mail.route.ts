import { Router } from "express";
import { sendMail } from "../controllers/mail.controller";
import { admin, protect } from "../middlewares/auth.middleware";
import { upload } from "../middlewares/multer.middleware";

const router = Router();

router
  .route("/")
  .post(
    protect,
    admin,
    upload.fields([{ name: "attachment", maxCount: 1 }]),
    sendMail
  );

export default router;
