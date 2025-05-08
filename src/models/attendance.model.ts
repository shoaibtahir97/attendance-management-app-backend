import { Document, model, Schema, Types } from "mongoose";
import { ISubject } from "./subject.model";

export interface IRecords {
  studentId: Types.ObjectId;
  status: string;
  reason: string;
  firstIntervention: string;
  secondIntervention: string;
  thirdIntervention: string;
}
export interface IAttendance extends Document {
  date: Date;
  group: Types.ObjectId;
  subject: Types.ObjectId | ISubject;
  teacher: Types.ObjectId;
  startTime: string;
  endTime: string;
  records: IRecords[];
}

const attendanceSchema = new Schema<IAttendance>(
  {
    date: {
      type: Date,
      required: true,
      index: true,
    },
    group: {
      type: Schema.Types.ObjectId,
      ref: "Group",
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
    records: [
      {
        studentId: {
          type: Schema.Types.ObjectId,
          ref: "Student",
          required: true,
        },
        status: {
          type: String,
          enum: ["present", "absent", "leave"],
          required: true,
        },
        reason: {
          type: String,
        },
        firstIntervention: {
          type: String,
        },
        secondIntervention: {
          type: String,
        },
        thirdIntervention: {
          type: String,
        },
      },
    ],
  },
  { timestamps: true }
);

export const Attendance = model("Attendance", attendanceSchema);
