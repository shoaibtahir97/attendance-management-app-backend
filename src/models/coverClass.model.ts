import { model, Schema } from "mongoose";

const coverClassSchema = new Schema(
  {
    timetableEntry: {
      type: Schema.Types.ObjectId,
      ref: "TimeTable",
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    teacher: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    coverTeacher: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    startTime: {
      type: String,
      required: true,
    },
    endTime: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

export const CoverClass = model("CoverClass", coverClassSchema);
