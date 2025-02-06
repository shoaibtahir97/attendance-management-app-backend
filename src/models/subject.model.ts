import { Document, Schema, Types, model } from "mongoose";

export interface ISubject extends Document {
  _id: Types.ObjectId;
  name: string;
  code: string;
  description?: string;
}

const subjectSchema = new Schema(
  {
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    description: { type: String },
  },
  { timestamps: true }
);

export const Subject = model("Subject", subjectSchema);
