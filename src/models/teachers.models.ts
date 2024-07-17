import mongoose from "mongoose";

const { Types, Schema, model } = mongoose;

interface ITeacher {
  name: string;
  email: string;
  phoneNumber: number;
}

const teachersSchema = new Schema<ITeacher>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    phoneNumber: { type: Number, required: true },
  },
  { timestamps: true }
);

export const Teacher = model("Teacher", teachersSchema);
