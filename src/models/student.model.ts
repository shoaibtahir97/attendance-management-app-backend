import { Document, model, Schema, Types } from "mongoose";
import { INote } from "./notes.model";

export interface IRepeatingSubjects {
  subject: Types.ObjectId;
  repeatYear: number;
  repeatSemester: number;
  repeatGroup: Types.ObjectId;
  hasPassed: boolean;
  passedAt: Date | null;
}

export interface IYearBackHistory {
  backedAt: Date;
  newCourseBatch: Types.ObjectId;
  reason: string;
}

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
  inActiveSince: Date | null;
  repeatingSubjects: IRepeatingSubjects[];
  originalCourseBatch: Types.ObjectId;
  currentCourseBatch: Types.ObjectId;
  yearBackHistory: IYearBackHistory[];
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
    studentId: { type: String, unique: true },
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
    repeatingSubjects: [
      {
        subject: { type: Schema.Types.ObjectId, ref: "Subject" },
        repeatYear: { type: Number, required: true },
        repeatSemester: { type: Number, required: true },
        repeatGroup: { type: Schema.Types.ObjectId, ref: "Group" },
        hasPassed: { type: Boolean, default: false },
        passedAt: { type: Date, default: null },
      },
    ],
    originalCourseBatch: { type: Schema.Types.ObjectId, ref: "Course" },
    currentCourseBatch: { type: Schema.Types.ObjectId, ref: "Course" },
    yearBackHistory: [
      {
        backedAt: { type: Date, default: Date.now },
        newCourseBatch: { type: Schema.Types.ObjectId, ref: "Course" },
        reason: { type: String },
      },
    ],
  },
  { timestamps: true }
);

export const Student = model("Student", studentSchema);
