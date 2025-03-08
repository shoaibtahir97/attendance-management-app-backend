import { Router } from "express";
import {
  downloadGroupAttendanceReportPdf,
  downloadStudentAttendanceReportPdf,
  getAttendanceReport,
  getGroupAttendanceReport,
  getStudentAttendanceReport,
} from "../controllers/reports.controller";
import {
  downloadWarningLetterReportPdf,
  getWarningLetterReport,
} from "../controllers/reports/warningLettersReport.controller";
import { protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/attendancereport").get(protect, getAttendanceReport);

router.route("/attendance/group").get(protect, getGroupAttendanceReport);

router
  .route("/attendance/group/download")
  .get(protect, downloadGroupAttendanceReportPdf);

router.route("/attendance/student").get(protect, getStudentAttendanceReport);
router
  .route("/attendance/student/download")
  .get(protect, downloadStudentAttendanceReportPdf);

// Warning Letter Report
router.route("/warningletter").get(protect, getWarningLetterReport);

router
  .route("/warningletter/download")
  .get(protect, downloadWarningLetterReportPdf);

export default router;
