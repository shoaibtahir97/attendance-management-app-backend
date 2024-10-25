import { Router } from "express";
import {
  createNotice,
  getAllNotices,
  updateNotice,
} from "../controllers/notice.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router
  .route("/")
  .get(protect, getAllNotices)
  .post(protect, admin, createNotice);

router.route("/:id").put(protect, admin, updateNotice);

export default router;
