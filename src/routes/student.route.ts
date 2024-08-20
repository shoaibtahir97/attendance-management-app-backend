import { Router } from "express";
import {
  getStudentById,
  getStudents,
  registerStudent,
  toggleStudentStatus,
  updateStudent,
} from "../controllers/student.controller.js";

const router = Router();

router.route("/").get(getStudents).post(registerStudent);

router.route("/:id").get(getStudentById).put(updateStudent);
// .patch(toggleStudentStatus);

export default router;
