import { Router } from "express";
import { admin, protect } from "../middlewares/auth.middleware";
import { upload } from "../middlewares/multer.middleware";
import {
  uploadTimeTable,
  getAllTimeTables,
  getTeacherTimeTable,
} from "../controllers/timetable.controller";

const router = Router();

router.route("/").get(protect, admin, getAllTimeTables);
router.route("/teacher").get(protect, getTeacherTimeTable);

router
  .route("/upload")
  .post(
    protect,
    admin,
    upload.fields([{ name: "timetable", maxCount: 1 }]),
    uploadTimeTable
  );

export default router;
