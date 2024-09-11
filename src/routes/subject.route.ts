import { Router } from "express";
import {
  createSubject,
  getSubjectById,
  getSubjects,
  getSubjectsList,
  updateSubject,
} from "../controllers/subject.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/").get(protect, getSubjects).post(protect, admin, createSubject);
router.route("/list").get(protect, getSubjectsList);

router
  .route("/:id")
  .get(protect, getSubjectById)
  .put(protect, admin, updateSubject);

export default router;
