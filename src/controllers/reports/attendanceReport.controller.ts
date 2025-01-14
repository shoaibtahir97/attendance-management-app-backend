import mongoose from "mongoose";
import { Attendance } from "../../models/attendance.model";
import { APIResponse } from "../../utils/APIResponse";
import { asyncHandler } from "../../utils/asyncHandler";

const getAllAttendanceReport = asyncHandler(async (req, res, next) => {
  console.log("req", req.query);

  const {
    studentId,
    studentName,
    groupId,
    courseId,
    subjectId,
    attendanceStatus,
    startDate,
    endDate,
  } = req.query;

  const matchStage: any = {};

  if (studentId)
    matchStage.studentId = new mongoose.Types.ObjectId(studentId as string);
  if (studentName)
    matchStage.studentName = new mongoose.Types.ObjectId(studentName as string);
  if (groupId)
    matchStage.group = new mongoose.Types.ObjectId(groupId as string);
  if (subjectId)
    matchStage.subject = new mongoose.Types.ObjectId(subjectId as string);
  // if(attendanceStatus)
  if (startDate && endDate) {
    matchStage.date = {
      $gte: new Date(startDate as string),
      $lte: new Date(endDate as string),
    };
  }
  console.log({ matchStage });

  const attendance = await Attendance.aggregate([
    {
      $match: matchStage,
    },
    {
      $lookup: {
        from: "students",
        localField: "studentId",
        foreignField: "studentId",
        as: "student",
      },
    },
    { $unwind: "$student" },
    {
      $lookup: {
        from: "groups",
        localField: "group",
        foreignField: "_id",
        as: "group",
      },
    },
    { $unwind: "$group" },
    {
      $lookup: {
        from: "subjects",
        localField: "subject",
        foreignField: "_id",
        as: "subject",
      },
    },
    { $unwind: "$subject" },
    {
      $lookup: {
        from: "courses",
        localField: "$group.course",
        foreignField: "_id",
        as: "course",
      },
    },
    { $unwind: "$course" },
    {
      $project: {
        _id: 0,
        ID: "$student.studentId",
        firstName: "$student.firstName",
        lastName: "$student.lastName",
        group: "$group.name",
        course: "$course.name",
        attendancePercentage: {
          $multiply: [
            {
              $divide: [
                {
                  $size: {
                    $filter: {
                      input: "$student.attendanceRecords",
                      as: "record",
                      cond: { $eq: ["$$record.status", "present"] },
                    },
                  },
                },
                { $size: "$student.attendanceRecords" },
              ],
            },
            100,
          ],
        },
        startDate: startDate || null,
        endDate: endDate || null,
      },
    },
  ]);

  if (attendance) {
    res.json(new APIResponse(200, attendance));
  } else {
    res.status(404);
    throw new Error("No data found");
  }
});

export { getAllAttendanceReport };
