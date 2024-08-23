import { asyncHandler } from "../utils/asyncHandler";
import { Student } from "../models/student.model";
import { errorHandler, notFound } from "../utils/APIError";
import { APIResponse } from "../utils/APIResponse";

// @desc   Fetch all student
// @route  GET /api/v1/students
// @access Private
const getStudents = asyncHandler(async (req, res): Promise<any> => {
  const { page, recordsPerPage, studentId, name, phoneNumber } = req.query;
  const pageNum = Number(page) - 1 || 0;
  const recordsPerPageNum = Number(recordsPerPage) || 10;
  const queryObj: any = {};

  if (name) {
    queryObj.$or = [
      { firstName: name ? new RegExp(name as string, "i") : undefined },
      { lastName: name ? new RegExp(name as string, "i") : undefined },
      { parentName: name ? new RegExp(name as string, "i") : undefined },
    ].filter((condition) => condition !== undefined); // Remove undefined conditions
  }

  if (studentId) queryObj.studentId = studentId;
  if (phoneNumber) queryObj.phoneNumber = phoneNumber;

  console.log({ pageNum, recordsPerPageNum });

  const totalStudents = await Student.countDocuments();
  const filteredStudents = await Student.countDocuments(queryObj);
  const students = await Student.find(queryObj)
    .limit(recordsPerPageNum)
    .skip(pageNum * recordsPerPageNum);

  const updatedStudents = students?.map((student, index) => ({
    id: student._id,
    firstName: student.firstName,
    lastName: student.lastName,
    studentId: student.studentId,
    phoneNumber: student.phoneNumber,
    emailAddress: student.emailAddress,
    address: student.address,
    gender: student.gender,
    dateOfBirth: student.dateOfBirth,
    parentName: student.parentName,
    emergencyNumber: student.parentName,
    numOfWarningLettersIssues: student.numOfWarningLettersIssued,
    isActive: student.isActive,
    registrationDate: student.createdAt,
  }));

  const response = {
    students: updatedStudents,
    totalRecordsCount: totalStudents,
    filteredRecordsCount: filteredStudents,
    totalPages: Math.ceil(totalStudents / recordsPerPageNum),
  };

  return res.json(new APIResponse(200, response));
});

// @desc   Fetch a single student
// @route  GET /api/v1/students/:id
// @access Private
const getStudentById = asyncHandler(async (req, res, next): Promise<any> => {
  const student = await Student.findById(req.params.id);
  if (student) {
    const updatedStudent = {
      id: student?._id,
      firstName: student?.firstName,
      lastName: student?.lastName,
      studentId: student?.studentId,
      phoneNumber: student?.phoneNumber,
      emailAddress: student?.emailAddress,
      address: student?.address,
      gender: student?.gender,
      dateOfBirth: student?.dateOfBirth,
      parentName: student?.parentName,
      emergencyNumber: student?.emergencyNumber,
      isActive: student.isActive,
      registrationDate: student.createdAt,
    };
    return res.json(new APIResponse(200, updatedStudent));
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// @desc   Register a student
// @route  POST /api/v1/students
// @access Private/Admin
const registerStudent = asyncHandler(async (req, res, next): Promise<any> => {
  // Get User details from frontend
  const {
    firstName,
    lastName,
    studentId,
    phoneNumber,
    emailAddress,
    address,
    gender,
    dateOfBirth,
    parentName,
    emergencyNumber,
    // group,
  } = req.body;

  // Validation for empty fields
  if (
    [
      firstName,
      lastName,
      studentId,
      phoneNumber,
      emailAddress,
      address,
      gender,
      dateOfBirth,
      parentName,
      emergencyNumber,
      // group,
    ].some((field) => field?.trim() === "")
  ) {
    res.status(400);
    throw new Error("All fields must be filled");
  }

  // Check if the student already exist in DB
  const isStudentRegistered = await Student?.findOne({
    $or: [{ emailAddress }, { phoneNumber }, { studentId }],
  });
  if (isStudentRegistered) {
    res.status(409);
    throw new Error("Student already registered");
  }

  // Create user object in DB
  const student = await Student.create({
    firstName,
    lastName,
    studentId,
    phoneNumber,
    emailAddress,
    address,
    gender,
    dateOfBirth,
    parentName,
    emergencyNumber,
    // group,
  });

  return res.json(
    new APIResponse(200, null, "Student registered successfully")
  );
});

// @desc Update a student
// @route PUT /api/v1/students/:id
// @access Private/Admin
const updateStudent = asyncHandler(async (req, res, next): Promise<any> => {
  const updatedStudent = await Student.findByIdAndUpdate(
    req.params.id,
    req.body,
    { new: true }
  );
  if (updatedStudent) {
    return res.json(new APIResponse(200, null, "Student updated successfully"));
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// @desc Toggle Student Status
// @route PATCH /api/v1/students/:id
// @access Private/Admin
const toggleStudentStatus = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { isActive } = req.body;
    console.log("body", req.body);
    console.log("params", req.params.id);

    const student = await Student.findOneAndUpdate(
      { _id: req.params.id },
      { isActive },
      {
        new: true,
      }
    );
    console.log("student", student);
    if (student) {
      return res.json(
        new APIResponse(
          200,
          student,
          `${student.isActive ? "Activated" : "Deactivated"} student successfully`
        )
      );
    } else {
      res.status(404);
      throw new Error("Resource not found");
    }
  }
);

export {
  getStudents,
  getStudentById,
  registerStudent,
  updateStudent,
  toggleStudentStatus,
};
