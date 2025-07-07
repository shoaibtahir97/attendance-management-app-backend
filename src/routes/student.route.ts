import { Router } from "express";
import {
  deleteStudent,
  getStudentById,
  getStudents,
  getStudentsList,
  registerBulkStudents,
  registerStudent,
  studentRepeatSubject,
  toggleRepeatSubjectStatus,
  toggleStudentStatus,
  updateStudent,
} from "../controllers/student.controller.js";
import { admin, protect } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";

const router = Router();

router
  .route("/")
  .get(protect, getStudents)
  .post(protect, admin, registerStudent)
  .delete(protect, admin, deleteStudent);

router.route("/list").get(protect, getStudentsList);

router
  .route("/upload")
  .post(
    protect,
    admin,
    upload.fields([{ name: "registerBulkStudents", maxCount: 1 }]),
    registerBulkStudents
  );

router
  .route("/:id")
  .get(protect, getStudentById)
  .put(protect, admin, updateStudent)
  .patch(protect, admin, toggleStudentStatus);

router.route("/:id/repeatsubjects").post(protect, admin, studentRepeatSubject);

router
  .route("/:id/repeatsubjects/passed")
  .patch(protect, admin, toggleRepeatSubjectStatus);
export default router;
