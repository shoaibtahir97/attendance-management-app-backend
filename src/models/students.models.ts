// import mongoose from "mongoose";

// const { Types, Schema, model } = mongoose;

// interface IStudent {
//   name: string;
//   email: string;
//   phoneNumber: number;
//   age: number;
//   fatherName: string;
//   group: Types.ObjectId;
//   numberOfWarningLettersIssued: Types.ObjectId;
// }

// const studentSchema = new Schema<IStudent>(
//   {
//     name: { type: String, required: true, unique: true },
//     email: { type: String, required: true, unique: true, lowercase: true },
//     phoneNumber: { type: Number, required: true },
//     age: { type: Number, required: true },
//     fatherName: { type: String, required: true },
//     group: { type: Schema.Types.ObjectId, ref: "Group", required: true },
//     numberOfWarningLettersIssued: {
//       type: Schema.Types.ObjectId,
//       ref: "WarningLetter",
//     },
//   },
//   { timestamps: true }
// );

// export const Student = model<IStudent>("Student", studentSchema);
