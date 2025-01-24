import { Note } from "../models/notes.model";
import { Student } from "../models/student.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";

const createNote = asyncHandler(async (req, res, next) => {
  const { studentId, note } = req.body;
  const { _id } = req.user;

  if (note === "") {
    res.status(400);
    throw new Error("Note is required");
  }
  if (studentId === "") {
    res.status(400);
    throw new Error("Student ID is required");
  }

  const createdNote = await Note.create({
    note,
    studentId,
    createdBy: _id,
  });

  const updatedStudent = await Student.findByIdAndUpdate(studentId, {
    $push: { notes: createdNote._id },
  });

  if (updatedStudent) {
    res.json(new APIResponse(200, createdNote, "Note added successfully"));
  } else {
    res.status(400);
    throw new Error("Invalid data");
  }
});

const updateNote = asyncHandler(async (req, res, next) => {
  const { note } = req.body;
  const { _id } = req.user;

  const updatedNote = await Note.findByIdAndUpdate(
    req.params.id,
    { note, createdBy: _id },
    {
      new: true,
    }
  );
  if (updatedNote) {
    res.json(new APIResponse(200, updatedNote, "Note updated successfully"));
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

const deleteNote = asyncHandler(async (req, res, next) => {
  const deletedNote = await Note.findByIdAndDelete(req.params.id);
  if (deletedNote) {
    res.json(new APIResponse(200, {}, "Note deleted successfully"));
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

export { createNote, deleteNote, updateNote };
