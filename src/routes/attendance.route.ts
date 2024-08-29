import { Router } from "express";
import {
  markAttendance,
  getAttendance,
} from "../controllers/attendance.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/").get(protect, getAttendance).post(protect, markAttendance);

export default router;
