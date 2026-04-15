import { Router } from "express";
import {
  downloadGroupAttendanceReportPdf,
  downloadStudentAttendanceReportPdf,
  getGroupAttendanceReport,
  getStudentAttendanceReport,
} from "../controllers/reports.controller";
import { getAllAttendanceReport } from "../controllers/reports/attendanceReport.controller";
import {
  getCourseReport,
  getCourseWithFailedStudentsReport,
  getCourseWithGroupsReport,
  getCourseWithSubjectReport,
  getCourseWithSubjectReportV2,
} from "../controllers/reports/courseReport.controller";
import { getGroupReport } from "../controllers/reports/groupReport.controller";
import {
  getStudentReport,
  getStudentResultReport,
} from "../controllers/reports/studentReport.controller";
import {
  downloadWarningLetterReportPdf,
  getWarningLetterReport,
} from "../controllers/reports/warningLettersReport.controller";
import { protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/attendancereport").get(protect, getAllAttendanceReport);

router.route("/attendance/group").get(protect, getGroupAttendanceReport);

router
  .route("/attendance/group/download")
  .get(protect, downloadGroupAttendanceReportPdf);

router.route("/attendance/student").get(protect, getStudentAttendanceReport);
router
  .route("/attendance/student/download")
  .get(protect, downloadStudentAttendanceReportPdf);

router.route("/course").get(protect, getCourseReport);
router.route("/coursegroups").get(protect, getCourseWithGroupsReport);
router.route("/coursegroups/v2").get(protect, getCourseWithSubjectReportV2);
router.route("/coursesubjects").get(protect, getCourseWithSubjectReport);
router.route("/failedstudents").get(protect, getCourseWithFailedStudentsReport);

// Warning Letter Report
router.route("/warningletter").get(protect, getWarningLetterReport);

router
  .route("/warningletter/download")
  .get(protect, downloadWarningLetterReportPdf);

router.route("/student").get(protect, getStudentReport);

router.route("/studentresult").get(protect, getStudentResultReport);

router.route("/group/:id").get(protect, getGroupReport);

export default router;
