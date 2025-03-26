import { Document, model, Schema, Types } from "mongoose";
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
  currentYear: number; // Track the current year of the student
  currentSemester: number; // Track the current semester of the student
  nationality: string;
  numOfWarningLettersIssued: Types.ObjectId[];
  notes: INote[];
  isActive: boolean;
  status: "active" | "graduated" | "on hold"; // Track student status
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
    studentId: { type: String },
    DOB: {
      type: Date,
    },
    gender: { type: String, required: true },
    phone: { type: String },
    email: {
      type: String,
      unique: true,
      lowercase: true,
    },
    group: { type: Schema.Types.ObjectId, ref: "Group", required: true },
    courseName: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    currentYear: {
      type: Number,
      default: 1, // Default to the first year
      min: 1,
      max: 4, // Assuming the maximum duration is 4 years
    },
    currentSemester: {
      type: Number,
      default: 1, // Default to the first semester
      min: 1,
      max: 2, // Assuming there are 2 semesters per year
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
