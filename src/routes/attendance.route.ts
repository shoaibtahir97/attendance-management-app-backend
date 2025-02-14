import { Router } from "express";
import {
  deleteAttendance,
  getAttendance,
  markAttendance,
} from "../controllers/attendance.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/").get(protect, getAttendance).post(protect, markAttendance);

router.route("/:id").delete(protect, admin, deleteAttendance);

export default router;
