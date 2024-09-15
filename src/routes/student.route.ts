import { Router } from "express";
import {
  getStudentById,
  getStudents,
  getStudentsList,
  registerBulkStudents,
  registerStudent,
  // toggleStudentStatus,
  updateStudent,
} from "../controllers/student.controller.js";
import { admin, protect } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";

const router = Router();

router
  .route("/")
  .get(protect, getStudents)
  .post(protect, admin, registerStudent);

router.route("/list").get(protect, admin, getStudentsList);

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
  .put(protect, admin, updateStudent);

export default router;
