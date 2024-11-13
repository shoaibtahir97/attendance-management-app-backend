import { model, Schema } from "mongoose";

const warningLetterSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    type: {
      type: String,
      enum: ["1st", "2nd", "3rd"],
      required: true,
    },
  },
  { timestamps: true }
);

export const WarningLetter = model("WarningLetter", warningLetterSchema);
