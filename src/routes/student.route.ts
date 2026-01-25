import { Router } from "express";
import {
  deleteStudent,
  getStudents,
  getStudentsList,
  registerBulkStudents,
  registerStudent,
  updateStudentsStatus,
} from "../controllers/students/student.controller.js";
import {
  addBulkRepeatSubjects,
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

router.route("/list").get(protect, getStudentsList);

router
  .route("/upload")
  .post(
    protect,
    admin,
    upload.fields([{ name: "registerBulkStudents", maxCount: 1 }]),
    registerBulkStudents
  );

router.route("/status").put(protect, admin, updateStudentsStatus);

router
  .route("/addbulkrepeatsubjects")
  .post(
    protect,
    admin,
    upload.fields([{ name: "uploadFailedStudents" }]),
    addBulkRepeatSubjects
  );

// router
//   .route("/:id")
//   .get(protect, getStudentById)
//   .put(protect, admin, updateStudent)
//   .patch(protect, admin, toggleStudentStatus);

router
  .route("/:id/repeatsubjects")
  .post(protect, admin, addStudentRepeatSubject)
  .put(protect, admin, updateRepeatSubject);

router
  .route("/:id/repeatsubjects/passed")
  .patch(protect, admin, toggleRepeatSubjectStatus);

export default router;
