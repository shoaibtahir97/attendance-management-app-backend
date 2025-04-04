import { Document, Schema, Types, model } from "mongoose";

interface IModules {
  year: number;
  subjects: Types.ObjectId[];
  moduleLead: Types.ObjectId[];
  groups: Types.ObjectId[];
}
interface ICourse extends Document {
  code: string;
  name: string;
  cohortStartDate: Date;
  cohortEndDate: Date;
  modules: IModules[];
  createdAt: Date;
  updatedAt: Date;
}

export const moduleEnum = {
  foundation: 0,
  firstYear: 1,
  secondYear: 2,
  thirdYear: 3,
};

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

const courseSchema = new Schema(
  {
    name: { type: String, required: true },
    intake: {
      type: Date,
      required: true,
    },
    type: { type: String, required: true, enum: ["BSc", "HND"] },
    duration: { type: Number, required: true },
    semesters: [semesterSchema],
  },
  { timestamps: true }
);

export const Course = model("Course", courseSchema);
