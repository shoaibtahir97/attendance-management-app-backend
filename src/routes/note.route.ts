import { Router } from "express";
import {
  createNote,
  deleteNote,
  updateNote,
} from "../controllers/notes.controller";
import { protect } from "../middlewares/auth.middleware";
import { upload } from "../middlewares/multer.middleware";

const router = Router();

router
  .route("/")
  .post(
    protect,
    upload.fields([{ name: "noteAttachment", maxCount: 1 }]),
    createNote
  );

router
  .route("/:id")
  .put(
    protect,
    upload.fields([{ name: "noteAttachment", maxCount: 1 }]),
    updateNote
  )
  .delete(protect, deleteNote);

export default router;
