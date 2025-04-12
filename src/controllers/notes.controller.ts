import { Note } from "../models/notes.model";
import { Student } from "../models/student.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
import {
  deleteFromCloudinary,
  updateFileOnCloudinary,
  uploadOnCloudinary,
} from "../utils/cloudinary";

const createNote = asyncHandler(async (req, res, next) => {
  const { studentId, note } = req.body;
  const { _id } = req.user;
  const files = req.files as { [fieldname: string]: Express.Multer.File[] };
  const noteAttachmentLocalPath: string = files?.noteAttachment?.[0]?.path!;

  if (note === "") {
    res.status(400);
    throw new Error("Note is required");
  }
  if (studentId === "") {
    res.status(400);
    throw new Error("Student ID is required");
  }
  let cloudinaryUrl;
  if (noteAttachmentLocalPath) {
    cloudinaryUrl = await uploadOnCloudinary(noteAttachmentLocalPath, "notes");
  }

  const createdNote = await Note.create({
    note,
    studentId,
    ...(cloudinaryUrl ? { noteAttachment: cloudinaryUrl } : null),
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
  const files = req.files as { [fieldname: string]: Express.Multer.File[] };
  const noteAttachmentLocalPath: string = files?.noteAttachment?.[0]?.path!;

  const attachedNote = await Note.findById(req.params.id);
  let cloudinaryUrl;
  if (attachedNote?.noteAttachment && noteAttachmentLocalPath) {
    cloudinaryUrl = await updateFileOnCloudinary(
      noteAttachmentLocalPath,
      attachedNote?.noteAttachment,
      "notes"
    );
  }
  const updatedNote = await Note.findByIdAndUpdate(
    req.params.id,
    { note, createdBy: _id, noteAttachment: cloudinaryUrl },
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
  const { studentId, noteId } = req.query;

  if ([studentId, noteId].some((field) => field === "")) {
    res.status(400);
    throw new Error("All fields are required");
  }

  const deletedNote = await Note.findByIdAndDelete(noteId);
  if (!deletedNote) {
    res.status(404);
    throw new Error("Note not found");
  }

  // Check if student exists before updating
  const student = await Student.findById(studentId);
  if (!student) {
    res.status(404);
    throw new Error("Student not found");
  }

  try {
    // Remove the note reference from the student's record
    await Student.findByIdAndUpdate(studentId, {
      $pull: { notes: noteId },
    });

    // Handle note attachment deletion
    if (deletedNote.noteAttachment) {
      await deleteFromCloudinary(deletedNote.noteAttachment, "notes");
    }

    res.json(new APIResponse(200, {}, "Note deleted successfully"));
  } catch (err) {
    res.status(500);
    throw new Error(
      "An error occurred while updating the student or deleting the attachment"
    );
  }
});

export { createNote, deleteNote, updateNote };
