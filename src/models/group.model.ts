import { Document, model, Schema, Types } from "mongoose";

export interface IGroup extends Document {
  _id: Types.ObjectId;
  name: string;
  isActive: boolean;
  course: Types.ObjectId;
  timeTable: Types.ObjectId | null;
  mergedFrom: Types.ObjectId[];
  mergedInto: Types.ObjectId | null;
  isMerged: boolean;
  isArchived: boolean;
  mergedAt: Date | null;
}

const groupSchema = new Schema<IGroup>(
  {
    name: { type: String, trim: true, unique: true, required: true },
    isActive: { type: Boolean, default: true },
    course: { type: Schema.Types.ObjectId, ref: "Course" },
    timeTable: {
      type: Schema.Types.ObjectId,
      ref: "TimeTable",
    },
    mergedFrom: [{ type: Schema.Types.ObjectId, ref: "Group" }],
    mergedInto: { type: Schema.Types.ObjectId, ref: "Group", default: null },
    isMerged: { type: Boolean, default: false },
    isArchived: { type: Boolean, default: false },
    mergedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Group = model<IGroup>("Group", groupSchema);
