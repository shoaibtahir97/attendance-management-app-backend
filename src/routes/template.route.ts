import { Router } from "express";
import {
  createTemplate,
  deleteTemplate,
  getTemplateById,
  getTemplates,
  updateTemplate,
} from "../controllers/template.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router
  .route("/")
  .get(protect, getTemplates)
  .post(protect, admin, createTemplate);

router
  .route("/:id")
  .get(protect, admin, getTemplateById)
  .put(protect, admin, updateTemplate)
  .delete(protect, admin, deleteTemplate);

export default router;
