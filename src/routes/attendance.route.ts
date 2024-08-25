import { Router } from "express";
import {
  markAttendance,
  getAttendance,
} from "../controllers/attendance.controller";

const router = Router();

router.route("/").get(getAttendance).post(markAttendance);

export default router;
