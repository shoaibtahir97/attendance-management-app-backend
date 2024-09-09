import { Router } from "express";
import {
  getStudentById,
  getStudents,
  registerStudent,
  // toggleStudentStatus,
  updateStudent,
} from "../controllers/student.controller.js";
import { admin, protect } from "../middlewares/auth.middleware.js";

const router = Router();

router
  .route("/")
  .get(protect, getStudents)
  .post(protect, admin, registerStudent);

router
  .route("/:id")
  .get(protect, getStudentById)
  .put(protect, admin, updateStudent);

export default router;
