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
  .get(protect, getTemplates)
  .post(protect, admin, createTemplate);

router.route("/:id").put(protect, admin, updateTemplate);

export default router;
