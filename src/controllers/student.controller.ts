import { asyncHandler } from "../utils/asyncHandler";
import { Student } from "../models/student.model";
import { errorHandler, notFound } from "../utils/APIError";
import { APIResponse } from "../utils/APIResponse";
import { Group } from "../models/group.model";
import { Document } from "mongoose";
import { Course } from "../models/course.model";

// @desc   Fetch all student
// @route  GET /api/v1/students
// @access Private
const getStudents = asyncHandler(async (req, res): Promise<any> => {
  const { page, recordsPerPage, studentId, name, phoneNumber, group } =
    req.query;
  const pageNum = Number(page) - 1 || 0;
  const recordsPerPageNum = Number(recordsPerPage) || 10;
  const queries = { studentId, phoneNumber, group };
  const queryObj: any = {};

  for (const [key, value] of Object.entries(queries)) {
    if (value) {
      queryObj[key] = value;
    }
  }

  if (name) {
    queryObj.$or = [
      { firstName: name ? new RegExp(name as string, "i") : undefined },
      { lastName: name ? new RegExp(name as string, "i") : undefined },
      { parentName: name ? new RegExp(name as string, "i") : undefined },
    ].filter((condition) => condition !== undefined); // Remove undefined conditions
  }

  const totalStudents = await Student.countDocuments();
  const filteredStudents = await Student.countDocuments(queryObj);
  const students = await Student.find(queryObj)
    .limit(recordsPerPageNum)
    .skip(pageNum * recordsPerPageNum);

  const updatedStudents = await Promise.all(
    students.map(async (student) => {
      const groupName = await Group.findOne(
        { _id: student.group },
        { name: 1, _id: 0 }
      ).exec();
      const course = await Course.findOne(
        { _id: student.courseName },
        { name: 1, _id: 0 }
      ).exec();
      const group = groupName ? groupName.get("name") : null;
      const courseName = course ? course.get("name") : null;
      return {
        ...student.toObject(),
        group,
        courseName,
      };
    })
  );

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
    return res.json(new APIResponse(200, student));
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
    phone,
    email,
    DOB,
    group,
    courseName,
    year,
  } = req.body;

  // Validation for empty fields
  if (
    [
      firstName,
      lastName,
      studentId,
      phone,
      email,
      DOB,
      group,
      courseName,
      year,
    ].some((field) => field?.trim() === "")
  ) {
    res.status(400);
    throw new Error("All fields must be filled");
  }

  // Check if the student already exist in DB
  const isStudentRegistered = await Student?.findOne({
    $or: [{ email }, { phone }, { studentId }],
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
    phone,
    email,
    DOB,
    group,
    courseName,
    year,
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
    return res.json(
      new APIResponse(200, updatedStudent, "Student updated successfully")
    );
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

    const student = await Student.findOneAndUpdate(
      { _id: req.params.id },
      { isActive },
      {
        new: true,
      }
    );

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

// @desc Register Bulk Students
// @route POST /api/v1/students/upload
// @access Private/Admin
const registerBulkStudents = asyncHandler(
  async (req, res, next): Promise<any> => {}
);

export {
  getStudents,
  getStudentById,
  registerStudent,
  updateStudent,
  toggleStudentStatus,
  registerBulkStudents,
};
