import { Router } from "express";
import {
  createNote,
  deleteNote,
  updateNote,
} from "../controllers/notes.controller";
import { protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/").post(protect, createNote);

router.route("/:id").put(protect, updateNote).delete(protect, deleteNote);

export default router;
