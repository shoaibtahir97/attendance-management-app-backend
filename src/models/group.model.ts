import { Schema, model } from "mongoose";

const groupSchema = new Schema(
  {
    name: { type: String, trim: true, unique: true, required: true },
    academicYear: { type: String, required: true, trim: true },
    // isActive: { type: Boolean, default: true },
    // course: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    timeTable: {
      type: Schema.Types.ObjectId,
      ref: "TimeTable",
    },
  },
  { timestamps: true }
);

export const Group = model("Group", groupSchema);
