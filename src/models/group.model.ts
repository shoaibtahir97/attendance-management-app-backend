import { Schema, model } from "mongoose";

const groupSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    academicYear: { type: String, required: true, trim: true },
    students: [{ type: Schema.Types.ObjectId, ref: "Student", required: true }],
    subjects: [{ type: Schema.Types.ObjectId, ref: "Subject", required: true }],
    teachers: [{ type: Schema.Types.ObjectId, ref: "Teacher", required: true }],
    timeTable: {
      type: Schema.Types.ObjectId,
      ref: "TimeTable",
      required: true,
    },
  },
  { timestamps: true }
);

export const Group = model("Group", groupSchema);
