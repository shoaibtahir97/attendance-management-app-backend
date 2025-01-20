import { model, Schema } from "mongoose";

const noteSchema = new Schema(
  {
    note: { type: String, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export const Notes = model("Note", noteSchema);
