import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
import { uploadOnCloudinary } from "../utils/cloudinary";
import { User } from "../models/user.model";

// @desc   Auth User and get token
// @route  POST api/v1/users/login
// @access Public

const authUser = asyncHandler(async (req, res, next) => {
  console.log(req.body);
  const { email, password } = req.body;
  res.send("Auth user");
});

// @desc   Register User
// @route  POST api/v1/users
// @access Private/Admin
const registerUser = asyncHandler(async (req, res, next): Promise<any> => {
  res.send("register User");
});

// @desc   Logout User / clear cookie
// @route  POST api/v1/users/logout
// @access Private
const logoutUser = asyncHandler(async (req, res, next): Promise<any> => {
  res.send("Logout User");
});

// @desc   Get User Profile
// @route  GET api/v1/users/profile
// @access Private
const getUserProfile = asyncHandler(async (req, res, next): Promise<any> => {
  res.send("User Profile");
});

// @desc   Update User Profile
// @route  PUT api/v1/users/profile
// @access Private
const updateUserProfile = asyncHandler(async (req, res, next): Promise<any> => {
  res.send("Update User Profile");
});

// @desc   Get Users
// @route  GET api/v1/users
// @access Private/Admin
const getUsers = asyncHandler(async (req, res, next): Promise<any> => {
  res.send("Get Users");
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
};
