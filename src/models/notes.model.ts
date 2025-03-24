import { Document, model, Schema, Types } from "mongoose";
import { IUser } from "./user.model";

export interface INote extends Document {
  note: string;
  noteAttachment: string;
  createdBy: Types.ObjectId | IUser;
  createdAt: Date;
  updatedAt: Date;
}

const noteSchema = new Schema<INote>(
  {
    note: { type: String, required: true },
    noteAttachment: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export const Note = model("Note", noteSchema);
