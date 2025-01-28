import fs from "fs";
import xlsx from "xlsx";
import { Course } from "../models/course.model";
import { Group } from "../models/group.model";
import { Student } from "../models/student.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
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
  const student = await Student.findById(req.params.id)
    .populate({
      path: "courseName",
      model: "Course",
      select: "name cohortStartDate",
    })
    .populate({ path: "group", model: "Group", select: "name" })
    .populate({
      path: "numOfWarningLettersIssued",
      model: "WarningLetter",
      select: "type createdAt",
    })
    .populate({
      path: "notes",
      model: "Note",
      select: "note createdBy updatedAt ",
      populate: {
        path: "createdBy",
        model: "User",
        select: "firstName lastName -_id",
      },
    });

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
    gender,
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
      gender,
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
    gender,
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

    const bulkOperations = [];
    for (const student of studentData) {
      const existingStudent = await Student.findOne({
        $or: [
          { studentId: student["Student ID"] },

          { email: student["Email"] },
        ],
      });

      let cohortDate = parseExcelDate(student["Cohort Date"]);

      //  Get or Create Course
      const course = await Course.findOneAndUpdate(
        {
          name: student["Course"]?.toLowerCase(),
          cohortStartDate: new Date(cohortDate!)?.toISOString(),
        },
        {
          $setOnInsert: {
            name: student["Course"]?.toLowerCase(),
            cohortStartDate: new Date(cohortDate!)?.toString(),
          },
        },
        { upsert: true, new: true }
      ).exec();

      // Get  or Create Group
      const group = await Group.findOneAndUpdate(
        {
          name: student["Group"],
        },
        { $setOnInsert: { name: student["Group"], course: course?._id } },
        { upsert: true, new: true }
      );

      let dobDate = parseExcelDate(student["DOB"]);

      if (existingStudent) {
        bulkOperations.push({
          updateOne: {
            filter: { _id: existingStudent._id },
            update: {
              $set: {
                studentId: student["Student ID"],
                firstName: student["First name"],
                lastName: student["Last name"],
                gender: student["Gender"],
                DOB: dobDate || new Date("1970-01-01"),
                phone: student["Phone"],
                email: student["Email"],
                nationality: student["Nationality"],
                group: group._id,
                courseName: course._id,
                year:
                  student["Year"]?.toLowerCase().trim() === "foundation year"
                    ? 0
                    : student["Year"]?.toLowerCase().trim() === "first year"
                      ? 1
                      : student["Year"]?.toLowerCase().trim() === "second year"
                        ? 2
                        : student["Year"]?.toLowerCase().trim() === "third year"
                          ? 3
                          : null,
              },
            },
          },
        });
      } else {
        bulkOperations.push({
          insertOne: {
            document: {
              studentId: student["Student ID"],
              firstName: student["First name"],
              lastName: student["Last name"],
              gender: student["Gender"],
              DOB: dobDate || new Date("1970-01-01"),
              phone: student["Phone"],
              email: student["Email"],
              nationality: student["Nationality"],
              group: group._id,
              courseName: course._id,
              year:
                student["Year"].toLowerCase().trim() === "foundation year"
                  ? 0
                  : student["Year"].toLowerCase().trim() === "first year"
                    ? 1
                    : student["Year"].toLowerCase().trim() === "second year"
                      ? 2
                      : student["Year"].toLowerCase().trim() === "third year"
                        ? 3
                        : null,
            },
          },
        });
      }
    }

    if (bulkOperations.length > 0) {
      await Student.bulkWrite(bulkOperations);
    }
    fs.unlinkSync(file);
    res.json(new APIResponse(201, null, "File uploaded successfully"));
  }
);

// @desc Get Student List
// @route GET api/v1/students/list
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

// @desc Delete Students
// @route DELETE api/v1/students
// @access Private/Admin
const deleteStudent = asyncHandler(async (req, res, next) => {
  const studentIds = req.body.studentIds;

  await Student.deleteMany({ _id: { $in: studentIds } });
  res.json(new APIResponse(200, null, "Students deleted successfully"));
});

export {
  deleteStudent,
  getStudentById,
  getStudents,
  getStudentsList,
  registerBulkStudents,
  registerStudent,
  toggleStudentStatus,
  updateStudent,
};
