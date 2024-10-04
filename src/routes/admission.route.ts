import { Router } from "express";
import { submitAdmissionForm } from "../controllers/admission.controller";

const router = Router();

router.route("/").post(submitAdmissionForm);

export default router;
