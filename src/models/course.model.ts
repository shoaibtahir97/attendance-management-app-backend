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
  year: {
    type: Number,
    enum: Object.values(moduleEnum),
    required: true,
  },
  subjects: [{ type: Schema.Types.ObjectId, ref: "Subject", required: true }],
  moduleLead: { type: Schema.Types.ObjectId, ref: "User", required: true },
  groups: [{ type: Schema.Types.ObjectId, ref: "Group" }],
});

const courseSchema = new Schema<ICourse>(
  {
    code: { type: String },
    name: { type: String, required: true },
    cohortStartDate: { type: Date, required: true },
    cohortEndDate: { type: Date },
    modules: [moduleSchema],
  },
  { timestamps: true }
);

export const Course = model("Course", courseSchema);
