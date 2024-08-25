import { Schema, model } from "mongoose";

const attendanceSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    subject: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    group: { type: Schema.Types.ObjectId, ref: "Group", required: true },
    teacher: { type: Schema.Types.ObjectId, ref: "Teacher", required: true },
    date: { type: Date, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    status: {
      type: String,
      enum: ["present", "absent", "late", "leave"],
      required: true,
    },
    reason: {
      type: String,
      required: function () {
        return this.status !== "present";
      },
      trim: true,
    },
  },
  { timestamps: true }
);

export const Attendance = model("Attendance", attendanceSchema);
