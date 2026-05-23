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

// @desc Delete Repeating Subject
// @route DELETE api/v1/students/:id/repeatsubjects/delete
// @access Private/Admin

const deleteRepeatSubject = asyncHandler(async (req, res, next) => {
  const studentId = req.params.id;
  const { repeatSubjectId } = req.body;

  const idToRemove = repeatSubjectId;
  if (!idToRemove) {
    res.status(400);
    throw new Error("Repeating subject id is required");
  }

  const student = await Student.findOneAndUpdate(
    { _id: studentId },
    {
      $pull: {
        repeatingSubjects: { _id: new mongoose.Types.ObjectId(idToRemove) },
      },
    },
    { new: true }
  );

  if (!student) {
    res.status(404);
    throw new Error("Student or repeating subject not found");
  }

  res.json(new APIResponse(200, null, "Repeating subject removed"));
});

export {
  addStudentRepeatSubject,
  deleteRepeatSubject,
  toggleRepeatSubjectStatus,
  updateRepeatSubject,
};
