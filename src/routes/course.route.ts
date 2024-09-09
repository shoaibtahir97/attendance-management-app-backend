import { Router } from "express";
import {
  createCourse,
  getCourseById,
  getCourses,
  updateCourse,
} from "../controllers/course.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/").get(protect, getCourses).post(protect, admin, createCourse);

router
  .route("/:id")
  .get(protect, getCourseById)
  .put(protect, admin, updateCourse);

export default router;
