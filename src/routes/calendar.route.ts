import { Router } from "express";
import { admin, protect } from "../middlewares/auth.middleware";
import { upload } from "../middlewares/multer.middleware";
import { uploadTimeTable } from "../controllers/timetable.controller";

const router = Router();

router
  .route("/upload")
  .post(
    protect,
    admin,
    upload.fields([{ name: "timetableFile", maxCount: 1 }]),
    uploadTimeTable
  );

export default router;
