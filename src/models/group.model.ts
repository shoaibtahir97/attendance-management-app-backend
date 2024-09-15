import { Schema, model } from "mongoose";

const groupSchema = new Schema(
  {
    name: { type: String, trim: true, unique: true, required: true },
    isActive: { type: Boolean, default: true },
    course: { type: Schema.Types.ObjectId, ref: "Course" },
    timeTable: {
      type: Schema.Types.ObjectId,
      ref: "TimeTable",
    },
  },
  { timestamps: true }
);

export const Group = model("Group", groupSchema);
