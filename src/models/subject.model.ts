import { Schema, model } from "mongoose";

const subjectSchema = new Schema(
  {
    name: { type: String, required: true },
    code: { type: String, required: true },
    description: { type: String, required: true },
    teachers: [{ type: Schema.Types.ObjectId, ref: "Teacher", required: true }],
  },
  {
    timestamps: true,
  }
);

export const Subject = model("Subject", subjectSchema);
