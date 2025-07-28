import { Router } from "express";
import {
  deleteStudent,
  getStudentById,
  getStudents,
  getStudentsList,
  getStudentsV2,
  registerBulkStudents,
  registerStudent,
  toggleStudentStatus,
  updateStudent,
} from "../controllers/students/student.controller.js";
import {
  addStudentRepeatSubject,
  toggleRepeatSubjectStatus,
  updateRepeatSubject,
} from "../controllers/students/studentSubjectRepeat.controller.js";
import { admin, protect } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";

const router = Router();

router
  .route("/")
  .get(protect, getStudents)
  .post(protect, admin, registerStudent)
  .delete(protect, admin, deleteStudent);

router.route("/v2").get(protect, getStudentsV2);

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

router
  .route("/:id/repeatsubjects")
  .post(protect, admin, addStudentRepeatSubject)
  .put(protect, admin, updateRepeatSubject);

router
  .route("/:id/repeatsubjects/passed")
  .patch(protect, admin, toggleRepeatSubjectStatus);

export default router;
