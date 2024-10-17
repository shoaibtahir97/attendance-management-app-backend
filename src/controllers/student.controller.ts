import { asyncHandler } from "../utils/asyncHandler";
import { Student } from "../models/student.model";
import { APIResponse } from "../utils/APIResponse";
import { Group } from "../models/group.model";
import xlsx from "xlsx";
import { Course } from "../models/course.model";
import fs from "fs";
import { parseExcelDate } from "../utils/formatDateTime";

// @desc   Fetch all student
// @route  GET /api/v1/students
// @access Private
const getStudents = asyncHandler(async (req, res): Promise<any> => {
  const { page, recordsPerPage, studentId, name, group } = req.query;
  const pageNum = Number(page) - 1 || 0;
  const recordsPerPageNum = Number(recordsPerPage) || 10;
  const queries = { studentId, group };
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
    nationality,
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
      nationality,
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
    nationality,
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
  async (req, res, next): Promise<any> => {
    const files = req.files as { [fieldname: string]: Express.Multer.File[] };
    const file = files?.registerBulkStudents?.[0]?.path;

    if (!file) {
      res.status(400);
      throw new Error("File not found");
    }
    // Read the file from the disk using fs

    const workbook = xlsx.readFile(file);
    const sheetName = workbook?.SheetNames[0];
    const sheet = workbook.Sheets[sheetName!];
    const studentData: any = xlsx.utils.sheet_to_json(sheet!);

    for (const student of studentData) {
      const existingStudent = await Student.findOne({
        $or: [
          { studentId: student["Student ID"] },
          { phone: student["Phone"], email: student["Email"] },
        ],
      });

      let cohortDate = parseExcelDate(student["Cohort Date"]);

      //  Get Course Id
      const course = await Course.findOne({
        name: student["Course"]?.toLowerCase(),
        cohort: new Date(cohortDate!).toISOString(),
      }).exec();

      let courseId = course ? course?._id : null;
      if (!course) {
        const newCourse = await Course.create({
          name: student["Course"]?.toLowerCase(),
          cohort: new Date(cohortDate!).toISOString(),
        });
        courseId = newCourse?._id;
      }

      // Get Group Id
      const group = await Group.findOne({ name: student["Group"] }).exec();
      let groupId = group ? group?._id : null;
      if (!group) {
        const newGroup = await Group.create({
          name: student["Group"],
          course: courseId,
        });
        groupId = newGroup?._id;
      }

      let dobDate = parseExcelDate(student["DOB"]);

      if (existingStudent) {
        // Update the existing student record with the fields from the Excel data
        (existingStudent.studentId = student["Student ID"]),
          (existingStudent.firstName = student["First name"]),
          (existingStudent.lastName = student["Last name"]),
          (existingStudent.DOB = dobDate ? dobDate : new Date("1970-01-01")),
          (existingStudent.phone = student["Phone"]),
          (existingStudent.email = student["Email"]),
          (existingStudent.nationality = student["Nationality"]),
          (existingStudent.group = groupId!),
          (existingStudent.courseName = courseId!),
          (existingStudent.year =
            student["Year"] === "Foundation year"
              ? 1
              : student["Year"] === "Second year"
                ? 2
                : student["Year"] === "Third year"
                  ? 3
                  : 0),
          // Update other fields as needed

          await existingStudent.save();
      } else {
        // student["DOB "]
        const newStudent = new Student({
          studentId: student["Student ID"],
          firstName: student["First name"],
          lastName: student["Last name"],
          DOB: dobDate ? dobDate : new Date("1970-01-01"),
          phone: student["Phone"],
          email: student["Email"],
          nationality: student["Nationality"],
          group: groupId,
          courseName: courseId,
          year:
            student["Year"] === "Foundation year"
              ? 0
              : student["Year"] === "First year"
                ? 1
                : student["Year"] === "Second year"
                  ? 2
                  : student["Year"] === "Third year"
                    ? 3
                    : null,
        });
        newStudent.save();
      }
    }
    fs.unlinkSync(file);
    res.json(new APIResponse(201, null, "File uploaded successfully"));
  }
);

// @desc Get Student List
// @route GET api/v1/student/list
// @access Private/Admin
const getStudentsList = asyncHandler(async (req, res, next) => {
  const { filter } = req.query;

  if (filter === "email") {
    const students = await Student.find({}, { email: 1 });
    const response = students.map((student) => ({
      value: student.email,
      label: student.email,
    }));

    res.json(new APIResponse(200, response));
  } else {
    const students = await Student.find({}, { firstName: 1, lastName: 1 });

    const response = students.map((student) => ({
      value: student._id,
      label: `${student.firstName} ${student.lastName}`,
    }));
    res.json(new APIResponse(200, response));
  }
});

const deleteStudent = asyncHandler(async (req, res, next) => {
  const studentIds = req.body.studentIds;

  await Student.deleteMany({ _id: { $in: studentIds } });
  res.json(new APIResponse(200, null, "Students deleted successfully"));
});

export {
  getStudents,
  getStudentById,
  registerStudent,
  updateStudent,
  toggleStudentStatus,
  registerBulkStudents,
  getStudentsList,
  deleteStudent,
};
