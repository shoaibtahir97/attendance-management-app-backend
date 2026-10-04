import { Schema, model } from "mongoose";
import { ICourse } from "../@types/course";

const moduleSchema = new Schema({
  name: {
    type: Schema.Types.ObjectId,
    ref: "Subject",
    required: true,
  },
  credits: {
    type: Number,
    required: true,
  },
  moduleLead: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
});

const semesterSchema = new Schema({
  year: {
    type: Number,
    required: true,
  },
  semester: {
    type: Number,
    required: true,
  },
  startDate: {
    type: Date,
    required: true,
  },
  endDate: {
    type: Date,
    required: true,
  },
  modules: [moduleSchema],
  breaks: [
    {
      startDate: {
        type: Date,
        required: true,
      },
      endDate: {
        type: Date,
        required: true,
      },
      reason: {
        type: String,
        required: true,
      },
    },
  ],
});

const courseSchema = new Schema<ICourse>(
  {
    name: { type: String, required: true },
    intake: {
      type: Date,
      required: true,
    },
    type: { type: String, required: true, enum: ["BSc", "HND", "NCC"] },
    duration: { type: Number, required: true },
    semesters: [semesterSchema],
  },
  { timestamps: true }
);

export const Course = model("Course", courseSchema);
