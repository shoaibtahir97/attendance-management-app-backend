import { Schema, model } from "mongoose";

const groupSchema = new Schema(
  {
    name: { type: String, trim: true, unique: true, required: true },
    academicYear: { type: String, required: true, trim: true },
    subjects: [{ type: Schema.Types.ObjectId, ref: "Subject", required: true }],
    isActive: { type: Boolean, default: true },
    timeTable: {
      type: Schema.Types.ObjectId,
      ref: "TimeTable",
      required: true,
    },
  },
  { timestamps: true }
);

export const Group = model("Group", groupSchema);
