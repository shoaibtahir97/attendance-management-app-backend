import crypto from "crypto";
import nodemailer from "nodemailer";
import { User } from "../models/user.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
import compile from "../utils/comileHandleBars";
import generateToken from "../utils/generateToken";

const { MAIL_HOST, MAIL_PASSWORD, MAIL_USERNAME, FRONTEND_URL } = process.env;

// @desc   Auth User and get token
// @route  POST api/v1/users/login
// @access Public
const authUser = asyncHandler(async (req, res, next): Promise<any> => {
  const { email, password } = req.body;

  if ([email, password].some((field: string) => field?.trim() === undefined)) {
    res.status(400);
    throw new Error("All fields are required");
  }

  const user = await User.findOne({ email });

  if (user?.isActive === false) {
    res.status(401);
    throw new Error("Access denied");
  }

  if (user && (await user.matchPassword(password))) {
    const userJSON = user.toJSON();

    generateToken(res, userJSON._id as string);

    return res.json(new APIResponse(200, { ...userJSON }));
  } else {
    res.status(401);
    throw new Error("Invalid email or password");
  }
});

// @desc   Register User
// @route  POST api/v1/users
// @access Private/Admin
const registerUser = asyncHandler(async (req, res, next): Promise<any> => {
  const {
    firstName,
    lastName,
    email,
    password,
    phone,
    role,
    subjects,
    gender,
    isActive,
  } = req.body;

  if (
    [firstName, lastName, email, password, phone, role, gender].some(
      (item) => item?.trim() === undefined || item?.trim() === null
    )
  ) {
    res.status(400);
    throw new Error("All fields are required");
  }

  if (role === "teacher" && subjects.length === 0) {
    res.status(400);
    throw new Error("Teacher's group and subject are required");
  }

  const isUserExist = await User.findOne({
    email: {
      $regex: new RegExp(`^${email?.trim()?.toLowerCase()}$`, "i"),
    },
  });

  if (isUserExist) {
    res.status(400);
    throw new Error("User already exist");
  }

  const user = await User.create({
    firstName,
    lastName,
    email,
    password,
    phone,
    role,
    gender,
    isActive,
    ...(role === "teacher" ? { subjects } : undefined),
  });

  if (user) {
    return res.json(
      new APIResponse(
        201,
        null,
        `${role === "admin" ? "Admin" : "Teacher"} created successfully`
      )
    );
  } else {
    res.status(400);
    throw new Error("Invalid user data");
  }
});

// @desc   Logout User / clear cookie
// @route  POST api/v1/users/logout
// @access Private
const logoutUser = asyncHandler(async (req, res, next): Promise<any> => {
  res.cookie("jwt", "", {
    httpOnly: true,
    expires: new Date(0),
  });

  return res.json(new APIResponse(200, "Logged out successfully"));
});

// @desc Request Reset Password
// @route POST api/v1/users/request-password-reset
// @access Public
const requestPasswordReset = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { email } = req.body;
    const user = await User.findOne({ email });

    if (!user) {
      res.status(404);
      throw new Error("User not found");
    }

    const resetToken = user.generateResetToken();
    await user.save();

    const resetUrl = `${FRONTEND_URL}/resetpassword?email=${email}&resetToken=${resetToken}`;

    const transporter = nodemailer.createTransport({
      host: MAIL_HOST,
      port: 465,
      secure: true,
      auth: {
        user: MAIL_USERNAME,
        pass: MAIL_PASSWORD,
      },
    });

    const emailData = {
      resetUrl,
      user: `${user.firstName} ${user.lastName}`,
      imageUrl:
        "https://sclondon.org.uk/demo/static/media/logo-transparent.1cf57aac88c0a22d1762.png",
    };

    const emailContent = await compile({
      templateName: "resetPassword",
      data: emailData,
    });

    const mailOptions = {
      from: MAIL_USERNAME,
      to: email,
      subject: "Password Reset Request",
      html: emailContent,
      tls: {
        rejectUnauthorized: false,
      },
    };

    transporter.sendMail(mailOptions, (err, info) => {
      if (err) {
        return res.status(500).json({ message: "Error sending email" });
      }
      res.json(new APIResponse(200, null, "Password reset email sent"));
    });
  }
);

// @desc Reset Password
// @route POST api/v1/users/reset-password
// @access Public
const resetPassword = asyncHandler(async (req, res, next): Promise<any> => {
  const { resetToken, email, password } = req.body;
  const hashedToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: new Date() },
  });

  if (!user) {
    res.status(400);
    throw new Error("Token is invalid or has expired");
  }

  await user.resetPassword(password);
  await user.save();

  res.json(new APIResponse(200, null, "Password reset successfully"));
});

// @desc   Get User Profile
// @route  GET api/v1/users/profile
// @access Private
const getUserProfile = asyncHandler(async (req, res, next): Promise<any> => {
  const user = await User.findById(req.user._id);

  if (!user) {
    res.status(404);
    throw new Error("Resource not found");
  }

  return res.json(new APIResponse(200, user.toJSON()));
});

// @desc   Update User Profile
// @route  PUT api/v1/users/profile
// @access Private
const updateUserProfile = asyncHandler(async (req, res, next): Promise<any> => {
  const user = await User.findById(req.user._id);

  if (user) {
    user.firstName = req.body.firstName || user.firstName;
    user.lastName = req.body.lastName || user.lastName;
    user.email = req.body.email || user.email;
    user.phone = req.body.phone || user.phone;
    user.role = req.body.role || user.role;
    user.subjects = req.body.subjects || user.subjects;

    if (req.body.password) {
      user.password = req.body.password;
    }
    const updatedUser = await user.save();

    res.json(new APIResponse(200, updatedUser.toJSON()));
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// @desc   Get Users
// @route  GET api/v1/users
// @access Private/Admin
const getUsers = asyncHandler(async (req, res, next): Promise<any> => {
  const { page, recordsPerPage, name, gender, email, id, role } = req.query;
  const pageNum = Number(page) - 1 || 0;
  const recordsPerPageNum = Number(recordsPerPage) || 10;
  const queryObj: any = {};
  const queries = { id, gender, email, name, role };

  for (const [key, value] of Object.entries(queries)) {
    if (value) {
      if (key === "id") {
        queryObj._id = value;
      }
      queryObj[key] = value;
    }
  }

  if (name) {
    queryObj.$or = [
      { firstName: name ? new RegExp(name as string, "i") : undefined },
      { lastName: name ? new RegExp(name as string, "i") : undefined },
    ].filter((condition) => condition !== undefined); // Remove undefined conditions
  }

  const totalUsers = await User.countDocuments();
  const filteredUsers = await User.countDocuments(queryObj);
  const users = await User.find(queryObj)
    .limit(recordsPerPageNum)
    .skip(pageNum * recordsPerPageNum);

  const response = {
    totalUsers,
    filteredUsers,
    users: users.map((user) => user.toJSON()),
  };

  return res.json(new APIResponse(200, response));
});

// @desc   Get User by Id
// @route  GET api/v1/users/:id
// @access Private/Admin
const getUserById = asyncHandler(async (req, res, next): Promise<any> => {
  const user = await User.findById(req.params.id);
  if (user) {
    return res.json(new APIResponse(200, user));
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// @desc   Update User
// @route  PUT api/v1/users/:id
// @access Private/Admin
const updateUserById = asyncHandler(async (req, res, next): Promise<any> => {
  const updatedUser = await User.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
  });

  if (updatedUser) {
    return res.json(
      new APIResponse(
        200,
        null,
        `${updatedUser.role === "teacher" ? "Teacher" : "Admin"} updated successfully`
      )
    );
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// @desc   Delete User
// @route  DELETE api/v1/users/:id
// @access Private/Admin
const deleteUser = asyncHandler(async (req, res, next): Promise<any> => {
  res.send("Delete User");
});

// @desc Get Users List
// @route GET api/v1/users/list
// @access Private
const getUsersList = asyncHandler(async (req, res, next) => {
  const { role, filter } = req.query;

  if (filter === "email") {
    const users = await User.find({ role }, { email: 1 });
    const response = users.map((user) => ({
      value: user.email,
      label: user.email,
    }));
    res.json(new APIResponse(200, response));
  } else {
    const users = await User.find({ role }, { firstName: 1, lastName: 1 });

    const response = users.map((user) => ({
      value: user._id,
      label: `${user.firstName} ${user.lastName}`,
    }));
    res.json(new APIResponse(200, response));
  }
});

const sendInviteLink = asyncHandler(async (req, res, next): Promise<any> => {
  const { email, firstName, gender, lastName, phone, role, subjects } =
    req.body;

  if (
    [firstName, lastName, phone, email, role, gender].some(
      (field) => field?.trim() === ""
    )
  ) {
    res.status(400);
    throw new Error("All fields must be filled");
  }

  if (role === "teacher" && subjects.length === 0) {
    res.status(400);
    throw new Error("Teacher's  subject are required");
  }

  const isTeacherRegistered = await User.findOne({
    $or: [{ email }, { phone }],
  });

  if (isTeacherRegistered) {
    res.status(409);
    throw new Error("Teacher already registered");
  }

  const teacher = await User.create({
    firstName,
    lastName,
    email,
    phone,
    role,
    gender,
    subjects,
    hasPendingInvitation: true,
  });
  return res.json(new APIResponse(200, null, "Email sent  successfully"));
});

export {
  authUser,
  deleteUser,
  getUserById,
  getUserProfile,
  getUsers,
  getUsersList,
  logoutUser,
  registerUser,
  requestPasswordReset,
  resetPassword,
  sendInviteLink,
  updateUserById,
  updateUserProfile,
};
