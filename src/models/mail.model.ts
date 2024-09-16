import { Schema, model } from "mongoose";

const mailSchema = new Schema(
  {
    from: { type: Schema.Types.ObjectId, ref: "User", required: true },
    recipients: [{ type: String, required: true }],
    subject: { type: String, required: true },
    body: { type: String, required: true },
    // attachment: { type: String },
  },
  { timestamps: true }
);

export const Mail = model("Mail", mailSchema);
