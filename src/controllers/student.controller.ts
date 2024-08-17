import { asyncHandler } from "../utils/asyncHandler";
import { Student } from "../models/student.model";
import { errorHandler, notFound } from "../utils/APIError";
import { APIResponse } from "../utils/APIResponse";
import { User } from "../models/user.model";

// @desc   Fetch all student
// @route  GET /api/v1/students
// @access Private
const getStudents = asyncHandler(async (req, res): Promise<any> => {
  const students = await Student.find({});
  return res.json(new APIResponse(200, students));
});

// @desc   Fetch a single student
// @route  GET /api/v1/students/:id
// @access Private
const getStudentById = asyncHandler(async (req, res, next): Promise<any> => {
  const student = await Student.findById(req.params.id);

  if (student) {
    return res.json(new APIResponse(200, student));
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// @desc   Register a student
// @route  POST /api/v1/students
// @access Private
const registerStudent = asyncHandler(async (req, res, next): Promise<any> => {
  // Get User details from frontend
  const {
    firstName,
    lastName,
    gender,
    dateOfBirth,
    rollNumber,
    email,
    phoneNumber,
    // group,
  } = req.body;

  // Validation for empty fields
  if (
    [
      firstName,
      lastName,
      gender,
      dateOfBirth,
      rollNumber,
      email,
      phoneNumber,
      // group,
    ].some((field) => field?.trim() === "")
  ) {
    res.status(400);
    throw new Error("All fields must be filled");
  }

  // Check if the student already exist in DB
  const isStudentRegistered = await Student?.findOne({
    $or: [{ email }, { phoneNumber }, { rollNumber }],
  });
  if (isStudentRegistered) {
    res.status(409);
    throw new Error("Student already registered");
  }

  // Create user object in DB
  const student = await Student.create({
    firstName,
    lastName,
    email,
    dateOfBirth,
    gender,
    phoneNumber,
    // group,
    rollNumber,
  });

  return res.json(
    new APIResponse(200, student, "Student registered successfully")
  );
});

export { getStudents, getStudentById, registerStudent };
