import { Schema, model } from "mongoose";
import bcrypt from "bcryptjs";
import { Document } from "mongoose";

interface AdminResponse {
  _id: string;
  name: string;
}
export interface IUser extends Document {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone: string;
  role: string;
  gender: string;
  userId: string;
  subjects?: string[] | AdminResponse[];
  isActive: boolean;
  hasPendingInvitation: boolean;
  timeTable?: any;
  matchPassword(enteredPassword: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },
    password: { type: String, required: [true, "Password is required"] },
    phone: { type: String, required: true },
    gender: {
      type: String,
      enum: ["man", "woman", "others", "prefer_not_to_say"],
      required: true,
    },
    role: {
      type: String,
      enum: ["teacher", "admin"],
      required: true,
    },
    subjects: [{ type: Schema.Types.ObjectId, ref: "Subject" }],
    timeTable: { type: Schema.Types.ObjectId, ref: "TimeTable" },
    isActive: { type: Boolean, default: false },
    hasPendingInvitation: { type: Boolean, default: true },
    // groups: [{ type: Schema.Types.ObjectId, ref: "Group" }],
  },
  { timestamps: true }
);

userSchema.methods.matchPassword = async function (
  enteredPassword: string
): Promise<boolean> {
  const password = this.password;
  return new Promise((resolve, reject) => {
    bcrypt.compare(enteredPassword, password, (err, success) => {
      if (err) {
        console.log("Error", err);
        return reject(err);
      }
      return resolve(success);
    });
  });
};

userSchema.methods.toJSON = function () {
  const user = this;
  const userObject = user.toObject();
  delete userObject.password;
  return userObject;
};

userSchema.pre<IUser>("save", async function (next) {
  if (!this.isModified("password")) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

export const User = model<IUser>("User", userSchema);
