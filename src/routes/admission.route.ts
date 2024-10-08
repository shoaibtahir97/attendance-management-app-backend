import { Router } from "express";
import { submitAdmissionForm } from "../controllers/admission.controller";
import { upload } from "../middlewares/multer.middleware";

const router = Router();

router.route("/").post(upload.array("documents"), submitAdmissionForm);

export default router;
