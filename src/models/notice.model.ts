import { Schema, model } from "mongoose";

const noticeSchema = new Schema({
  // title: { type: String, required: true },
  // description: {type:String, required:true},
  // publish
});

export const Notice = model("Notice", noticeSchema);
