import { Router } from "express";
import {
  downloadGroupAttendanceReportPdf,
  getAttendanceReport,
  getGroupAttendanceReport,
} from "../controllers/reports.controller";
import { protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/attendance/group").get(protect, getGroupAttendanceReport);

router
  .route("/attendance/group/download")
  .get(protect, downloadGroupAttendanceReportPdf);
export default router;
