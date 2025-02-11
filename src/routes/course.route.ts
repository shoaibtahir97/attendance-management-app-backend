import { Router } from "express";
import {
  createCourse,
  deleteCourse,
  getCourseById,
  getCourses,
  getCoursesList,
  updateCourse,
} from "../controllers/course.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/").get(protect, getCourses).post(protect, admin, createCourse);
router.route("/list").get(protect, getCoursesList);

router
  .route("/:id")
  .get(protect, getCourseById)
  .put(protect, admin, updateCourse)
  .delete(protect, admin, deleteCourse);

export default router;
