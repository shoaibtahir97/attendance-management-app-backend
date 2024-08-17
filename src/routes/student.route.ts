import { Router } from "express";
import {
  getStudentById,
  getStudents,
  registerStudent,
} from "../controllers/student.controller.js";

const router = Router();

router.route("/").get(getStudents);

router.route("/:id").get(getStudentById);

router.route("/").post(registerStudent);

export default router;
