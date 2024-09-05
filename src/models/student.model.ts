import { Schema, model, Types } from "mongoose";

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
    course: { type: Types.ObjectId, ref: "Course", required: true },
    parentName: { type: String },
    emergencyNumber: { type: String },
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
