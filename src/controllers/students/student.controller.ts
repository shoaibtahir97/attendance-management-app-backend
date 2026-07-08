import fs from "fs";
import mongoose, { Types } from "mongoose";
import xlsx from "xlsx";
import { Course } from "../../models/course.model";
import { Group } from "../../models/group.model";
import { Student, STUDENT_STATUSES } from "../../models/student.model";
import { User } from "../../models/user.model";
import { APIResponse } from "../../utils/APIResponse";
import { asyncHandler } from "../../utils/asyncHandler";
import { parseExcelDate } from "../../utils/formatDateTime";

interface IStudentData {
  studentId: string;
  firstName: string;
  lastName: string;
  gender: string;
  DOB: Date;
  phone: string;
  email: string;
  nationality: string;
  group: Types.ObjectId;
  courseName: Types.ObjectId;
  year: number;
}

interface ExcelStudentData {
  "Student ID": number;
  "First name": string;
  "Last name": string;
  DOB: number;
  Phone: number;
  Email: string;
  Gender: string;
  Nationality: string;
  Group: string;
  Course: string;
  "Cohort Date": number;
  Year: string;
}

// @desc   Fetch all student
// @route  GET /api/v1/students
// @access Private
const getStudents = asyncHandler(async (req, res): Promise<any> => {
  const {
    page,
    recordsPerPage,
    studentId,
    name,
    group,
    course,
    subject,
    isRepeating,
    hasPassed: passStatus,
    status,
  } = req.query;

  const pageNum = Number(page) - 1 || 0;
  const recordsPerPageNum = Number(recordsPerPage) || 10;
  const queries = { studentId, group, course };
  const queryObj: any = {};

  if (name) {
    const queryName = (name as string).trim();
    const parts = queryName.split(/\s+/);

    queryObj.$or = [
      { firstName: new RegExp(queryName, "i") },
      { lastName: new RegExp(queryName, "i") },
      { email: new RegExp(queryName, "i") },
    ];

    if (parts.length >= 2) {
      queryObj.$or.push({
        firstName: new RegExp(parts[0]!, "i"),
        lastName: new RegExp(parts.slice(1).join(" "), "i"),
      });
    }
  }

  if (subject && group) {
    const groupId = new mongoose.Types.ObjectId(group as string);
    const subjectId = new mongoose.Types.ObjectId(subject as string);

    const hasPassed =
      passStatus === "false" ? false : passStatus === "true" ? true : undefined;

    // Build the $elemMatch object properly
    const repeatingMatch: any = {
      subject: subjectId,
      group: groupId,
    };

    if (typeof hasPassed === "boolean") {
      repeatingMatch.hasPassed = hasPassed;
    }

    const regularStudentsInGroup: any = {
      group: groupId,
      $or: [
        { currentYear: { $ne: 1 } },
        {
          repeatingSubjects: {
            $not: {
              $elemMatch: { hasPassed: false },
            },
          },
        },
      ],
    };

    const repeatingThisSubjectInGroup: any = {
      repeatingSubjects: { $elemMatch: repeatingMatch },
    };

    queryObj.$or = [regularStudentsInGroup, repeatingThisSubjectInGroup];
  } else {
    if (studentId) queryObj.studentId = studentId;
    if (group) queryObj.group = group;
    if (course) queryObj.course = course;
  }
  if (status) queryObj.status = status;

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
      const updatedBy = await User.findById(student.statusUpdatedBy, {
        firstName: 1,
        lastName: 1,
      }).exec();

      return {
        _id: student._id,
        studentId: student.studentId,
        firstName: student.firstName,
        lastName: student.lastName,
        year: student.currentYear,
        semester: student.currentSemester,
        status: student.status,
        updatedBy: updatedBy
          ? `${updatedBy.firstName} ${updatedBy.lastName}`
          : null,
        updatedOn: student.statusUpdatedOn,
        group,
        courseName,
        isRepeating:
          isRepeating === "true"
            ? student?.repeatingSubjects?.some(
                (sub) =>
                  sub?.hasPassed === false &&
                  String(sub.subject) === String(subject)
              )
            : student.repeatingSubjects.some((sub) => sub.hasPassed === false),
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
      select: "note createdBy updatedAt noteAttachment ",
      populate: {
        path: "createdBy",
        model: "User",
        select: "firstName lastName -_id",
      },
    })
    .populate({
      path: "repeatingSubjects.subject",
      model: "Subject",
      select: "name",
    })
    .populate({
      path: "repeatingSubjects.group",
      model: "Group",
      select: "name",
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
      email,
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
    $or: [{ email }, { studentId }],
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

// @desc Update Student Statuses and push into history arrays
// @route PUT /api/v1/students/status
// @access Private/Admin
const updateStudentsStatus = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { studentIds, status, reason } = req.body;

    if (!studentIds?.length || !status) {
      res.status(400);
      throw new Error("studentIds and status are required");
    }

    if (!STUDENT_STATUSES.includes(status)) {
      res.status(400);
      throw new Error("Invalid student status");
    }

    const updatedBy = req.user._id;
    const now = new Date();

    const result = await Student.updateMany(
      { _id: { $in: studentIds } },
      {
        $set: {
          status,
          statusUpdatedAt: now,
          statusUpdatedBy: updatedBy,
        },
        $push: {
          statusHistory: {
            status,
            changedBy: updatedBy,
            changedAt: now,
            reason: reason || "",
          },
        },
      }
    );

    return res.json(
      new APIResponse(200, null, "Student(s) status updated successfully")
    );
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

    const workbook = xlsx.readFile(file);
    const sheetName = workbook?.SheetNames[0];
    const sheet = workbook.Sheets[sheetName!];
    const studentData: ExcelStudentData[] = xlsx.utils.sheet_to_json(sheet!);

    const requiredColumns = [
      "Student ID",
      "First name",
      "Last name",
      "DOB",
      "Phone",
      "Email",
      "Gender",
      "Nationality",
      "Group",
      "Course",
      "Cohort Date",
      "Year",
    ];

    const firstRow = studentData[0]!;

    const missingColumns = requiredColumns.filter(
      (column) => !(column in firstRow)
    );

    if (missingColumns.length > 0) {
      fs.unlinkSync(file);
      res.status(400);
      throw new Error(`Missing required columns: ${missingColumns.join(", ")}`);
    }

    try {
      const bulkOperations = [];

      const duplicateStudentIds = studentData
        .map((student) => student["Student ID"])
        .filter((studentId, index, arr) => arr.indexOf(studentId) !== index);

      if (duplicateStudentIds.length > 0) {
        res.status(400);
        throw new Error(
          `Duplicate Student Id found: ${duplicateStudentIds.join()}`
        );
      }

      const duplicateEmails = studentData
        .map((student) => student.Email.toLowerCase().trim())
        .filter((email, index, arr) => arr.indexOf(email) !== index);

      if (duplicateEmails.length > 0) {
        res.status(400);
        throw new Error(`Duplicate Emails found: ${duplicateEmails.join()}`);
      }

      for (const [index, student] of studentData.entries()) {
        let {
          ["Student ID"]: studentId,
          ["First name"]: firstName,
          ["Last name"]: lastName,
          DOB: dob,
          Phone: phone,
          Email: email,
          Gender: gender,
          Nationality: nationality,
          Group: group,
          Course: course,
          ["Cohort Date"]: intake,
          Year: year,
        } = student;

        if (
          [
            studentId,
            firstName,
            lastName,
            dob,
            phone,
            email,
            gender,
            nationality,
            group,
            course,
            intake,
            year,
          ].some((field) => field === undefined || field === null)
        ) {
          res.status(400);
          throw new Error(`All fields must be filled on row ${index + 2}`);
        }

        let parsedCohortDate = parseExcelDate(intake);

        // Normalize cohortStartDate to store only the date part
        const normalizedCohortDate = new Date(parsedCohortDate!);

        const cohortMonthStart = new Date(normalizedCohortDate);
        cohortMonthStart.setUTCDate(1); // First day of the month
        cohortMonthStart.setUTCHours(0, 0, 0, 0);

        const existingCourse = await Course.findOne({
          name: {
            $regex: new RegExp(`^${course?.trim()?.toLowerCase()}$`, "i"),
          },
          intake: cohortMonthStart,
        });

        if (!existingCourse) {
          res.status(400);
          throw new Error(`Course not found at row ${index + 2}`);
        }

        const existingGroup = await Group.findOne({
          name: {
            $regex: new RegExp(`^${group?.trim()?.toLowerCase()}$`, "i"),
          },
        });

        if (!existingGroup) {
          res.status(400);
          throw new Error(`Group not found at row ${index + 2}`);
        }

        const isStudentRegistered = await Student?.findOne({
          $or: [{ email }, { studentId }],
        });

        if (isStudentRegistered) {
          res.status(409);
          throw new Error(`Student already registered at row ${index + 2}`);
        }

        let dobDate = parseExcelDate(dob);

        // Prepare the student data
        const studentUpdatedData: IStudentData = {
          studentId: studentId.toString(),
          firstName,
          lastName,
          gender,
          DOB: dobDate || new Date("1970-01-01"),
          phone: phone ? phone?.toString() : "",
          email,
          nationality: nationality ?? "",
          group: existingGroup._id,
          courseName: existingCourse._id,
          year:
            year?.toLowerCase()?.trim() === "foundation year"
              ? 0
              : year?.toLowerCase()?.trim() === "first year"
                ? 1
                : year?.toLowerCase()?.trim() === "second year"
                  ? 2
                  : year?.toLowerCase()?.trim() === "third year"
                    ? 3
                    : 0,
        };

        bulkOperations.push({
          updateOne: {
            filter: { email }, // Use email as the unique identifier
            update: { $set: studentUpdatedData },
            upsert: true, // Insert if not found
          },
        });
      }

      if (bulkOperations.length > 0) {
        await Student.bulkWrite(bulkOperations);

        fs.unlinkSync(file);

        return res.json(
          new APIResponse(200, null, "Timetable uploaded successfully")
        );
      } else {
        fs.unlinkSync(file);
        res.status(400);
        throw new Error("No data found in the file");
      }
    } catch (err) {
      fs.unlinkSync(file);
      res.status(400);
      throw new Error(err.message);
    }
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

// async function moveStudentsToNextSemesterOrYear() {
//   const currentDate = new Date();

//   // Find all active students
//   const students = await Student.find({ status: "active" }).populate({
//     path: "courseName",
//     model: "Course",
//     select: "name",
//   });

//   for (const student of students) {
//     const course: any = student.courseName;

//     // Find the current semester for the student
//     const currentSemester = course.semesters.find(
//       (semester: any) =>
//         semester.year === student.currentYear &&
//         semester.semester === student.currentSemester
//     );

//     if (!currentSemester) {
//       console.error(`Semester not found for student ${student._id}`);
//       continue;
//     }

//     // Check if the current date is past the end date of the current semester
//     if (currentDate > currentSemester.endDate) {
//       let newYear = student.currentYear;
//       let newSemester = student.currentSemester;

//       if (student.currentSemester < course.semesters.length) {
//         // Move to the next semester
//         newSemester += 1;
//       } else {
//         // Move to the next year and reset semester
//         if (student.currentYear < course.duration) {
//           newYear += 1;
//           newSemester = 1;
//         } else {
//           // Student has completed the course
//           student.status = "graduated";
//           await student.save();
//           continue;
//         }
//       }

//       // Update the student's year and semester
//       student.currentYear = newYear;
//       student.currentSemester = newSemester;

//       // Find or create a new group for the next semester/year
//       // const newGroup = await Group.findOne({
//       //   course: course._id,
//       //   year: newYear,
//       //   semester: newSemester,
//       // });

//       // if (!newGroup) {
//       //   // Create a new group if it doesn't exist
//       //   const newGroup = await Group.create({
//       //     name: `Year ${newYear} Semester ${newSemester} Group`,
//       //     course: course._id,
//       //     year: newYear,
//       //     semester: newSemester,
//       //     isActive: true,
//       //   });
//       // }

//       // // Assign the student to the new group
//       // student.group = newGroup._id;

//       // Save the updated student
//       await student.save();
//     }
//   }
export {
  deleteStudent,
  getStudentById,
  getStudents,
  getStudentsList,
  registerBulkStudents,
  registerStudent,
  updateStudent,
  updateStudentsStatus,
};
