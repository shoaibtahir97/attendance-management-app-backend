import { Router } from "express";
import markAttendance from "../controllers/attendance.controller";

const router = Router();

router.route("/").post(markAttendance);

export default router;
