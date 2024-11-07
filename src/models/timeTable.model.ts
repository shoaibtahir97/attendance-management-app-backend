import { Document, model, Schema, Types } from "mongoose";

export interface TimeTableDocument extends Document {
  group: Types.ObjectId;
  entries: TimeTableEntries[];
}

export interface TimeTableEntries {
  dayOfWeek:
    | "Monday"
    | "Tuesday"
    | "Wednesday"
    | "Thursday"
    | "Friday"
    | "Saturday"
    | "Sunday";
  subject: Types.ObjectId;
  teacher: Types.ObjectId;
  startTime: string;
  endTime: string;
  _id?: Types.ObjectId;
}

const timeTableSchema = new Schema<TimeTableDocument>(
  {
    group: {
      type: Schema.Types.ObjectId,
      ref: "Group",
      required: true,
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
        teacher: {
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
        room: {
          type: String,
          required: true,
        },
      },
    ],
  },
  { timestamps: true }
);

export const TimeTable = model("TimeTable", timeTableSchema);
