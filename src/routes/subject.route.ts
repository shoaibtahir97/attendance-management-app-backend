import { Router } from "express";
import { createSubject } from "../controllers/subject.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/").post(protect, admin, createSubject);

export default router;
