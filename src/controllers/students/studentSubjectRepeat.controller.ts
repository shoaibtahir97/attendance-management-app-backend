// @desc Mark Repeating Attendance
// @route POST api/v1/students/:id/repeatsubjects

import mongoose from "mongoose";
import { Course } from "../../models/course.model";
import { Group } from "../../models/group.model";
import { Student } from "../../models/student.model";
import { APIResponse } from "../../utils/APIResponse";
import { asyncHandler } from "../../utils/asyncHandler";
// @desc Add Repeating Subject
// @route POST /api/v1/students/"studentId/repeatsubjects"
// @access Private/Admin
const addStudentRepeatSubject = asyncHandler(async (req, res, next) => {
  const studentId = req.params.id;
  const { subject, group } = req.body;

  // Check for student exist
  const student = await Student.findById(studentId);
  if (!student) {
    res.status(404);
    throw new Error("Student not found");
  }
  // Check for group exist
  const groupData = await Group.findById(group);
  if (!groupData) {
    res.status(404);
    throw new Error("Group not found");
  }

  // Checking if the new group assigning is part of the same cohort
  if (groupData.course?.toString() === student?.courseName.toString()) {
    res.status(400);
    throw new Error(
      "Group of same cohort cannot be assigned for failed subject."
    );
  }

  // Checking Course exist
  const course = await Course.findById(student?.courseName).lean();

  if (!course) {
    res.status(404);
    throw new Error("Course not found");
  }

  // Check if failed subject is part of course
  const allCourseSubjects = course.semesters.flatMap((semester) =>
    semester.modules.map((module) => module.name.toString())
  );

  console.log("allCourseSubjects", allCourseSubjects);

  if (!allCourseSubjects.includes(subject)) {
    res.status(400);
    throw new Error("Subject not found in enrolled course");
  }

  // Checking if subject is already in repeatingSubject array which has not been passed
  const alreadyRepeatingSubject = student?.repeatingSubjects.find(
    (repSub) => repSub.subject.toString() === subject && !repSub.hasPassed
  );

  if (alreadyRepeatingSubject) {
    res.status(400);
    throw new Error("Student is already repeating this subject");
  }

  student.repeatingSubjects.push({
    subject,
    hasPassed: false,
    lastUpdated: new Date(),
    group,
  });

  // If student is in the first year, update their assigned group
  if (student.currentYear === 1) {
    // Save original course batch if not already saved, then move student
    // to the repeating batch/course and assign the new group.
    if (!student.originalCourseBatch) {
      student.originalCourseBatch = student.courseName as any;
    }
    student.currentCourseBatch = (groupData.course as any) || null;
    student.courseName = (groupData.course as any) || student.courseName;
    student.group = group;
  }

  await student.save();

  res.json(new APIResponse(200, null, "Subject added to repeating list"));
});

// @desc Update Repeating Subject Entry
// @route PUT /api/v1/students/:studentId/repeatsubjects
// @access Private/Admin
const updateRepeatSubject = asyncHandler(async (req, res, next) => {
  const studentId = req.params.id;
  const { subject, group, repeatId } = req.body;

  const student = await Student.findById(studentId);
  if (!student) {
    res.status(404);
    throw new Error("Student not found");
  }

  const groupData = await Group.findById(group);
  if (!groupData) {
    res.status(404);
    throw new Error("Group not found");
  }

  if (groupData.course?.toString() === student.courseName.toString()) {
    res.status(400);
    throw new Error(
      "Group of same cohort cannot be assigned for failed subject."
    );
  }

  const course = await Course.findById(student.courseName).lean();
  if (!course) {
    res.status(404);
    throw new Error("Course not found");
  }

  const allCourseSubjects = course.semesters
    .flatMap((semester) => semester.modules)
    .map((module) => module.name.toString());

  if (!allCourseSubjects.includes(subject.toString())) {
    res.status(400);
    throw new Error("Subject not found in student's course");
  }

  const subjectEntry = student.repeatingSubjects.find(
    (repeatSub) => repeatSub?._id?.toString() === repeatId
  );

  if (!subjectEntry) {
    res.status(404);
    throw new Error("Repeating subject entry not found");
  }

  // Check for duplicate (excluding this entry)
  const duplicateRepeat = student.repeatingSubjects.find(
    (repSub: any) =>
      repSub._id.toString() !== repeatId &&
      repSub.subject.toString() === subject &&
      !repSub.hasPassed
  );
  if (duplicateRepeat) {
    res.status(400);
    throw new Error("Student is already repeating this subject");
  }

  // ✅ Apply updates
  subjectEntry.subject = subject;
  subjectEntry.group = group;
  subjectEntry.lastUpdated = new Date();

  // If student is in first year and group changed to a repeating batch,
  // ensure we record original/current course batches and update courseName.
  if (student.currentYear === 1) {
    if (!student.originalCourseBatch) {
      student.originalCourseBatch = student.courseName as any;
    }
    student.currentCourseBatch = (groupData.course as any) || student.currentCourseBatch;
    student.courseName = (groupData.course as any) || student.courseName;
    // Also update assigned group to the new repeating group
    student.group = group;
  }
  await student.save();

  res.json(new APIResponse(200, subjectEntry, "Repeating subject updated"));
});

// @desc Update Status of Repeating Subject
// @route PATCH api/v1/students/:id/repeatsubjects/passed
// @access Private/Admin
const toggleRepeatSubjectStatus = asyncHandler(async (req, res, next) => {
  const studentId = req.params.id;
  const { hasPassed, repeatSubjectId } = req.body;

  const student = await Student.findOneAndUpdate(
    {
      _id: studentId,
      "repeatingSubjects._id": new mongoose.Types.ObjectId(repeatSubjectId),
    },
    {
      $set: {
        "repeatingSubjects.$.hasPassed": hasPassed,
        "repeatingSubjects.$.lastUpdated": new Date(),
      },
    },
    { new: true }
  );
  if (!student) {
    res.status(400);
    throw new Error("Student not found");
  }

  res.json(new APIResponse(200, null, "Subject marked as passed"));
});

// const addBulkRepeatSubjects = asyncHandler(async (req, res, next) => {
//   const files = req.files as { [fieldname: string]: Express.Multer.File[] };
//   const file = files?.registerBulkStudents?.[0]?.path;

//   if (!file) {
//     res.status(400);
//     throw new Error("File not found");
//   }

//   const workbook = xlsx.readFile(file);
//   const sheetName = workbook?.SheetNames[0];
//   const sheet = workbook.Sheets[sheetName!];
//   const studentRepeatData: ExcelFailedStudentData[] = xlsx.utils.sheet_to_json(
//     sheet!
//   );

//   const requiredColumns = ["Student Id", "Group", "Year", "Subjects"];

//   const firstRow = studentRepeatData[0]!;

//   const hasAllColumns = requiredColumns.every((col) => col in firstRow);

//   if (!hasAllColumns) {
//     res.status(400);
//     throw new Error(
//       `Invalid file format. Required columns: ${requiredColumns.join(", ")}`
//     );
//   }

//   try {
//     const bulkOperations = [];

//     const duplicateStudentIds = studentRepeatData
//       .map((data) => data["Student Id"])
//       .filter((studentId, index, arr) => arr.indexOf(studentId) !== index);

//     if (duplicateStudentIds.length > 0) {
//       res.status(400);
//       throw new Error(
//         `Duplicate Student Ids found in the file: ${duplicateStudentIds.join(", ")}`
//       );
//     }

//     for (const student of studentRepeatData) {
//       const {
//         "Student Id": studentId,
//         Group: group,
//         Year: year,
//         Subjects: subjects,
//       } = student;

//       if ([studentId, group, year, subjects].some((field) => !field)) {
//         res.status(400);
//         throw new Error(
//           `Missing required fields in the file for Student Id: ${studentId}`
//         );
//       }

//       if (!Array.isArray(subjects) || subjects.length === 0) {
//         res.status(400);
//         throw new Error(
//           `Subjects must be a non-empty array for Student Id: ${studentId}`
//         );
//       }

//       // Check if student exists
//       const studentRecord = await Student.findOne({ studentId }).lean();

//       if (!studentRecord) {
//         res.status(404);
//         throw new Error(`Student not found for Student Id: ${studentId}`);
//       }

//       // Check if group exists
//       const groupRecord = await Group.findOne({ name: group }).lean();

//       if (!groupRecord) {
//         res.status(404);
//         throw new Error(`Group not found: ${group}`);
//       }

//       if (
//         groupRecord.course?.toString() === studentRecord?.courseName.toString()
//       ) {
//         res.status(400);
//         throw new Error(
//           "Group of same cohort cannot be assigned for failed subject."
//         );
//       }

//       const course = await Course.findById(studentRecord?.courseName).lean();

//       if (!course) {
//         res.status(404);
//         throw new Error("Course not found");
//       }

//       // Check if failed subject is part of course
//       const allCourseSubjects = course.semesters.flatMap((semester) =>
//         semester.modules.map((module) => module.name.toString())
//       );

//       if (!allCourseSubjects.sort().join(",") === subjects.sort().join(",")) {
//         res.status(400);
//         throw new Error(
//           `One or more subjects not found in enrolled course for Student Id: ${studentId}`
//         );
//       }
//     }
//   } catch (err) {
//     fs.unlinkSync(file);
//     res.status(400);
//     throw new Error(err.message);
//   }
// });

const addBulkRepeatSubjects = asyncHandler(async (req, res, next) => {});

export {
  addBulkRepeatSubjects,
  addStudentRepeatSubject,
  toggleRepeatSubjectStatus,
  updateRepeatSubject,
};
