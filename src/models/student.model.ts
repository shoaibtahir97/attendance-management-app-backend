import { Schema, model, Types } from "mongoose";
import { moduleEnum } from "./course.model";

const studentSchema = new Schema(
  {
    firstName: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    lastName: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    studentId: { type: String, unique: true, required: true },
    DOB: { type: Date, required: true },
    phone: { type: String, required: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },
    group: { type: Schema.Types.ObjectId, ref: "Group", required: true },
    courseName: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    year: {
      type: Number,
      enum: Object.values(moduleEnum),
      required: true,
    },
    nationality: {
      type: String,
      required: true,
    },
    numOfWarningLettersIssued: [
      {
        type: Schema.Types.ObjectId,
        ref: "WarningLetter",
      },
    ],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Student = model("Student", studentSchema);
