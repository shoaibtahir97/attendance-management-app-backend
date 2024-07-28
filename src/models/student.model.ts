import mongoose, { Schema } from "mongoose";

const studentSchema = new Schema(
  {
    firstName: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    lastName: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    gender: { type: String, required: true },
    dateOfBirth: { type: Date, required: true },
    rollNumber: { type: Number, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    phoneNumber: { type: Number, required: true },
    photo: {
      type: String, //Cloudinary URL
      required: true,
    },
    group: { type: Schema.Types.ObjectId, ref: "Group", required: true },
    numOfWarningLettersIssues: [
      {
        type: Schema.Types.ObjectId,
        ref: "WarningLetter",
        required: true,
      },
    ],
  },
  { timestamps: true }
);

export const Student = mongoose.model("Student", studentSchema);
