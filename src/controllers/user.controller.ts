import nodemailer from "nodemailer";
import { Subject } from "../models/subject.model";
import { User } from "../models/user.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
import generateToken from "../utils/generateToken";

const { MAIL_HOST, MAIL_PASSWORD, MAIL_USERNAME } = process.env;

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

  if (user && (await user.matchPassword(password))) {
    const userJSON = user.toJSON();

    let subjects = await Subject.find({}, { _id: 1, name: 1 });

    const subjectIds = userJSON.subjects?.map((subjectId) =>
      subjectId.toString()
    );

    if (userJSON.role === "teacher") {
      subjects = subjects.filter((subject) =>
        subjectIds?.includes(subject._id.toString())
      );
    }
    generateToken(res, userJSON._id as string);

    return res.json(new APIResponse(200, { ...userJSON, subjects }));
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
  } = req.body;

  if (
    [firstName, lastName, email, password, phone, role, gender].some(
      (item) => item?.trim() === undefined
    )
  ) {
    res.status(400);
    throw new Error("All fields are required");
  }

  if (role === "teacher" && subjects.length === 0) {
    res.status(400);
    throw new Error("Teacher's group and subject are required");
  }

  const isUserExist = await User.findOne({ email });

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

// @desc Reset Password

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
    const resetUrl = `https://sclondon.org.uk/portal/${resetToken}`;
    const transporter = nodemailer.createTransport({
      host: MAIL_HOST,
      port: 465,
      secure: true,
      auth: {
        user: MAIL_USERNAME,
        pass: MAIL_PASSWORD,
      },
    });

    const mailOptions = {
      from: MAIL_USERNAME,
      to: email,
      subject: "Password Reset Request",
      // html: body,
      text: `You requested a password reset. Click the following link to reset your password: ${resetUrl}`,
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

// const registerBulkStudents = asyncHandler(
//   async (req, res, next): Promise<any> => {
//     const files = req.files as { [fieldname: string]: Express.Multer.File[] };
//     const file = files?.registerBulkUsers?.[0]?.path;

//     if (!file) {
//       res.status(400);
//       throw new Error("File not found");
//     }
//     // Read the file from the disk using fs

//     const workbook = xlsx.readFile(file);
//     const sheetName = workbook?.SheetNames[0];
//     const sheet = workbook.Sheets[sheetName!];
//     const userData: any = xlsx.utils.sheet_to_json(sheet!);

//     for (const user of userData) {
//       const existingUser = await User.findOne({
//         $or: [
//           { studentId: student["Student ID "] },
//           { phone: student["Phone "], email: student["Email "] },
//         ],
//       });
//       // Get Group Id
//       const group = await Group.findOne({ name: student["Group "] }).exec();
//       let groupId = group ? group?._id : null;
//       if (!group) {
//         const newGroup = await Group.create({
//           name: student["Group "],
//         });
//         groupId = newGroup?._id;
//       }
//       //  Get Course Id
//       const course = await Course.findOne({
//         name: student["Course Name "],
//       }).exec();
//       let courseId = course ? course?._id : null;
//       if (!course) {
//         const newCourse = await Course.create({
//           name: student["Course Name "],
//         });
//         courseId = newCourse?._id;
//       }

//       let dobDate = parseExcelDate(student["DOB "]);

//       if (existingStudent) {
//         // Update the existing student record with the fields from the Excel data
//         (existingStudent.studentId = student["Student ID "]),
//           (existingStudent.firstName = student["First name "]),
//           (existingStudent.lastName = student["Last name "]),
//           (existingStudent.DOB = dobDate ? dobDate : new Date("1970-01-01")),
//           (existingStudent.phone = student["Phone "]),
//           (existingStudent.email = student["Email "]),
//           (existingStudent.group = groupId!),
//           (existingStudent.courseName = courseId!),
//           (existingStudent.year =
//             student["Year "] === "First year "
//               ? 1
//               : student["Year "] === "Second year "
//                 ? 2
//                 : student["Year "] === "Third year "
//                   ? 3
//                   : 0),
//           // Update other fields as needed

//           await existingStudent.save();
//       } else {
//         // student["DOB "]
//         const newStudent = new Student({
//           studentId: student["Student ID "],
//           firstName: student["First name "],
//           lastName: student["Last name "],
//           DOB: dobDate ? dobDate : new Date("1970-01-01"),
//           phone: student["Phone "],
//           email: student["Email "],
//           group: groupId,
//           courseName: courseId,
//           year:
//             student["Year "] === "Foundation year "
//               ? 0
//               : student["Year "] === "First year "
//                 ? 1
//                 : student["Year "] === "Second year "
//                   ? 2
//                   : student["Year "] === "Third year "
//                     ? 3
//                     : null,
//         });
//         newStudent.save();
//       }
//     }
//     fs.unlinkSync(file);
//     res.json(new APIResponse(201, null, "File uploaded successfully"));
//   }
// );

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
  sendInviteLink,
  updateUserById,
  updateUserProfile,
};
