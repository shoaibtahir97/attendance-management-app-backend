import { Router } from "express";
import { getAttendanceReport } from "../controllers/reports.controller";

const router = Router();

router.route("/attendance").get(getAttendanceReport);

export default router;
