import { Router } from "express";
import { createSubject, getSubjects } from "../controllers/subject.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/").post(protect, admin, createSubject).get(protect, getSubjects);

export default router;
