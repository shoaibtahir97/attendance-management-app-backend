import { Router } from "express";
import {
  createTemplate,
  getTemplates,
  updateTemplate,
} from "../controllers/template.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router
  .route("/")
  .post(protect, admin, createTemplate)
  .get(protect, getTemplates);

router.route("/:id").put(protect, admin, updateTemplate);

export default router;
