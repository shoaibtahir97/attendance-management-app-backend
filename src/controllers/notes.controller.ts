import { Notes } from "../models/notes.model";
import { asyncHandler } from "../utils/asyncHandler";

const createNote = asyncHandler(async (req, res, next) => {
  const { note } = req.body;
  const { _id } = req.user;
  const body = {};
  const note = Notes.create();
});

export { createNote };
