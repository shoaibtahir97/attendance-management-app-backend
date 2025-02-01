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
}

const studentSchema = new Schema<IStudent>(
  {
    firstName: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    lastName: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    studentId: { type: String },
    DOB: {
      type: Date,
      // required: true
    },
    gender: { type: String, required: true },
    phone: { type: String },
    email: {
      type: String,
      // required: true,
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
      // required: true,
    },
    numOfWarningLettersIssued: [
      {
        type: Schema.Types.ObjectId,
        ref: "WarningLetter",
      },
    ],
    notes: [{ type: Schema.Types.ObjectId, ref: "Note" }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Student = model("Student", studentSchema);
