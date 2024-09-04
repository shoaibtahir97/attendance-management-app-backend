import { Schema, model } from "mongoose";

const courseSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    subjects: [{ type: Schema.Types.ObjectId, ref: "Subject", required: true }],
    groups: [{ type: Schema.Types.ObjectId, ref: "Group", required: true }],
    moduleLead: { type: Schema.Types.ObjectId, ref: "User", required: true },
    cohortStartDate: { type: Date, required: true },
  },
  { timestamps: true }
);

export const Course = model("Course", courseSchema);
