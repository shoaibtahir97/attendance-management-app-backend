import { Schema, model } from "mongoose";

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
    studentId: { type: String, required: true },
    phoneNumber: { type: String, required: true },
    emergencyNumber: { type: String, required: true },
    gender: { type: String, required: true },
    dateOfBirth: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    address: { type: String, required: true },
    parentName: { type: String, required: true },
    // avatar: {
    //   type: String, //Cloudinary URL
    //   required: true,
    // },
    group: { type: Schema.Types.ObjectId, ref: "Group", required: true },
    numOfWarningLettersIssued: [
      {
        type: Schema.Types.ObjectId,
        ref: "WarningLetter",
        required: true,
      },
    ],
  },
  { timestamps: true }
);

export const Student = model("Student", studentSchema);
