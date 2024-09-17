import { Document, Schema, model, Types } from "mongoose";

export interface TimeTableDocument extends Document {
  ownerType: "Group" | "User";
  owner: Types.ObjectId;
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
  group?: Types.ObjectId;
  teacher?: Types.ObjectId;
  startTime: string;
  endTime: string;
}

const timeTableSchema = new Schema<TimeTableDocument>(
  {
    ownerType: {
      type: String,
      enum: ["Group", "User"],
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
          required: function () {
            return this.ownerType === "Group";
          },
        },
        teacher: {
          type: Schema.Types.ObjectId,
          ref: "User",
          required: function () {
            return this.ownerType === "User";
          },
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
    ],
  },
  { timestamps: true }
);

export const TimeTable = model("TimeTable", timeTableSchema);
