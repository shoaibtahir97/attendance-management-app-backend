import { Router } from "express";
import {
  downloadGroupAttendanceReportPdf,
  downloadStudentAttendanceReportPdf,
  getAttendanceReport,
  getGroupAttendanceReport,
  getStudentAttendanceReport,
} from "../controllers/reports.controller";
import { protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/attendance/group").get(protect, getGroupAttendanceReport);

router
  .route("/attendance/group/download")
  .get(protect, downloadGroupAttendanceReportPdf);

router.route("/attendance/student").get(protect, getStudentAttendanceReport);
router
  .route("/attendance/student/download")
  .get(protect, downloadStudentAttendanceReportPdf);

export default router;
