import { Schema, model } from "mongoose";

const timeTableSchema = new Schema(
  {
    ownerType: {
      type: String,
      enum: ["Group", "Teacher"],
      required: true,
    },
    owner: {
      type: Schema.Types.ObjectId,
      required: true,
      refPath: "ownerType",
    },
    entries: [
      {
        dayOfWeek: {
          type: String,
          enum: [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday",
          ],
          required: true,
        },
        subject: {
          type: Schema.Types.ObjectId,
          ref: "Subject",
          required: true,
        },
        group: {
          type: Schema.Types.ObjectId,
          ref: "Group",
          required: true,
        },
        teacher: {
          type: Schema.Types.ObjectId,
          ref: "Teacher",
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
        coverTeacher: {
          type: Schema.Types.ObjectId,
          ref: "Teacher",
        },
      },
    ],
  },
  { timestamps: true }
);

export const TimeTable = model("TimeTable", timeTableSchema);
