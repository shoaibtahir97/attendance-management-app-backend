import { Document, model, Schema, Types } from "mongoose";
import { moduleEnum } from "./course.model";
import { INote } from "./notes.model";

export interface IStudent extends Document {
  _id: Types.ObjectId;
  firstName: string;
  lastName: string;
  studentId: string;
  DOB: Date;
  gender: string;
  phone: string;
  email: string;
  group: Types.ObjectId;
  courseName: Types.ObjectId;
  year: number;
  nationality: string;
  numOfWarningLettersIssued: Types.ObjectId[];
  notes: INote[];
  isActive: boolean;
  inActiveSince: Date | null;
}

const studentSchema = new Schema<IStudent>(
  {
    firstName: {
      type: String,
      required: true,
    },
    lastName: {
      type: String,
      required: true,
    },
    studentId: { type: String, required: true, unique: true },
    DOB: { type: Date },
    gender: { type: String, required: true },
    phone: { type: String },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },
    group: { type: Schema.Types.ObjectId, ref: "Group", required: true },
    courseName: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    year: {
      type: Number,
      enum: Object.values(moduleEnum),
      required: true,
    },
    nationality: {
      type: String,
    },
    numOfWarningLettersIssued: [
      {
        type: Schema.Types.ObjectId,
        ref: "WarningLetter",
      },
    ],
    notes: [{ type: Schema.Types.ObjectId, ref: "Note" }],
    isActive: { type: Boolean, default: true },
    inActiveSince: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Student = model("Student", studentSchema);
