import { Router } from "express";
import {
  createSubject,
  getSubjects,
  getSubjectsList,
} from "../controllers/subject.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/").post(protect, admin, createSubject).get(protect, getSubjects);

router.route("/list").get(protect, getSubjectsList);

export default router;
