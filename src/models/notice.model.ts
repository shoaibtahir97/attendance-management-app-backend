import { Schema, model } from "mongoose";

const noticeSchema = new Schema({
  title: { type: String, required: true },
  description: { type: String },
  date: { type: Date, required: true },
  isActive: { type: Boolean, default: true },
});

export const Notice = model("Notice", noticeSchema);
