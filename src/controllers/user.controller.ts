import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
import { User } from "../models/user.model";
import generateToken from "../utils/generateToken";
import { Group } from "../models/group.model";
import { Subject } from "../models/subject.model";

// @desc   Auth User and get token
// @route  POST api/v1/users/login
// @access Public
const authUser = asyncHandler(async (req, res, next): Promise<any> => {
  const { emailAddress, password } = req.body;

  if (
    [emailAddress, password].some(
      (field: string) => field?.trim() === undefined
    )
  ) {
    res.status(400);
    throw new Error("All fields are required");
  }

  const user = await User.findOne({ emailAddress });

  if (user && (await user.matchPassword(password))) {
    const userJSON = user.toJSON();
    let groups = await Group.find({}, { _id: 1, name: 1 }).lean();
    let subjects = await Subject.find({}, { _id: 1, name: 1 });

    const groupIds = userJSON.groups?.map((groupId) => groupId.toString());
    const subjectIds = userJSON.subjects?.map((subjectId) =>
      subjectId.toString()
    );

    if (userJSON.role === "teacher") {
      groups = groups.filter((group) =>
        groupIds?.includes(group._id.toString())
      );
      subjects = subjects.filter((subject) =>
        subjectIds?.includes(subject._id.toString())
      );
    }
    generateToken(res, userJSON._id as string);

    return res.json(new APIResponse(200, { ...userJSON, groups, subjects }));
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
    emailAddress,
    password,
    phoneNumber,
    role,
    subjects,
    groups,
  } = req.body;

  if (
    [firstName, lastName, emailAddress, password, phoneNumber, role].some(
      (item) => item?.trim() === undefined
    )
  ) {
    res.status(400);
    throw new Error("All fields are required");
  }

  if (role === "teacher" && (subjects.length === 0 || groups.length === 0)) {
    res.status(400);
    throw new Error("Teacher's group and subject are required");
  }

  const isUserExist = await User.findOne({ emailAddress });

  if (isUserExist) {
    res.status(400);
    throw new Error("User already exist");
  }

  const user = await User.create({
    firstName,
    lastName,
    emailAddress,
    password,
    phoneNumber,
    role,
    ...(role === "teacher" ? { subjects, groups } : undefined),
  });

  if (user) {
    return res.json(
      new APIResponse(
        201,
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
  console.log("request", req.body);
  const user = await User.findById(req.user._id);

  if (user) {
    user.firstName = req.body.firstName || user.firstName;
    user.lastName = req.body.lastName || user.lastName;
    user.emailAddress = req.body.emailAddress || user.emailAddress;
    user.phoneNumber = req.body.phoneNumber || user.phoneNumber;
    user.role = req.body.role || user.role;
    user.subjects = req.body.subjects || user.subjects;
    user.groups = req.body.groups || user.groups;

    if (req.body.password) {
      user.password = req.body.password;
    }
    console.log("user", user);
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
  const { page, recordsPerPage, name, phoneNumber, role, groups, subjects } =
    req.query;
  const pageNum = Number(page) - 1 || 0;
  const recordsPerPageNum = Number(recordsPerPage) || 10;
  const queryObj: any = {};
  const queries = { phoneNumber, role, groups, subjects };

  for (const [key, value] of Object.entries(queries)) {
    if (value) {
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
  res.send("Get User by ID");
});

// @desc   Update User
// @route  PUT api/v1/users/:id
// @access Private/Admin
const updateUserById = asyncHandler(async (req, res, next): Promise<any> => {
  res.send("Update User");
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
  const { role } = req.query;

  const users = await User.find({ role }, { firstName: 1, lastName: 1 });

  const response = users.map((user) => ({
    value: user._id,
    label: `${user.firstName} ${user.lastName}`,
  }));
  res.json(new APIResponse(200, response));
});

export {
  authUser,
  registerUser,
  logoutUser,
  getUserProfile,
  updateUserProfile,
  getUsers,
  getUserById,
  updateUserById,
  deleteUser,
  getUsersList,
};
