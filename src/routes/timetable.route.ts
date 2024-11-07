import { Router } from "express";
import {
  assignCoverTeacher,
  getAllTimeTables,
  getTeacherTimeTable,
  uploadTimeTable,
} from "../controllers/timetable.controller";
import { admin, protect } from "../middlewares/auth.middleware";
import { upload } from "../middlewares/multer.middleware";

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

router.route("/coverteacher").post(protect, admin, assignCoverTeacher);

export default router;
