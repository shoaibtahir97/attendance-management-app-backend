import { Schema, model } from "mongoose";

export const moduleEnum = {
  foundation: 0,
  firstYear: 1,
  secondYear: 2,
  thirdYear: 3,
};

const moduleSchema = new Schema({
  year: {
    type: Number,
    enum: Object.values(moduleEnum),
    required: true,
  },
  // cohortStartDate: { type: Date, required: true },
  // cohortEndDate: { type: Date, required: true },
  subjects: [{ type: Schema.Types.ObjectId, ref: "Subject", required: true }],
  moduleLead: { type: Schema.Types.ObjectId, ref: "User", required: true },
  groups: [{ type: Schema.Types.ObjectId, ref: "Group" }],
});

const courseSchema = new Schema(
  {
    code: { type: String },
    name: { type: String, required: true },
    cohort: { type: String, required: true },
    modules: [moduleSchema],
  },
  { timestamps: true }
);

export const Course = model("Course", courseSchema);
