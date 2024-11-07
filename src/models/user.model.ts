import bcrypt from "bcryptjs";
import crypto from "crypto";
import { Document, Schema, model } from "mongoose";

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
  generateResetToken(): Promise<string>;
  resetPasswordToken: string;
  resetPasswordExpires: Date;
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
    resetPasswordToken: { type: String },
    resetPasswordExpires: { type: Date },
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

userSchema.methods.generateResetToken = function (): string {
  const resetToken = crypto.randomBytes(20).toString("hex");
  this.resetPasswordToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");
  this.resetPasswordExpires = Date.now() + 3600000; // Token expires in 1 hour
  return resetToken;
};

userSchema.methods.resetPassword = async function (
  newPassword: string
): Promise<void> {
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(newPassword, salt);
  this.resetPasswordToken = undefined;
  this.resetPasswordExpires = undefined;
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
