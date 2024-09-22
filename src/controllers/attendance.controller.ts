import { AttendanceRecord } from "../@types/attendanceRecord";
import { Attendance } from "../models/attendance.model";
import { Student } from "../models/student.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
import { Request, Response, NextFunction } from "express";

// @desc   Fetch marked attendance
// @route  GET /api/v1/attendance
// @access Private
const getAttendance = asyncHandler(async (req, res): Promise<any> => {
  const { date, subject, group } = req.query;

  const attendance = await Attendance.findOne({
    group,
    subject,
    date,
  });
  // .populate({
  //   path: "records.student",
  //   select: "firstName lastName",
  //   model: "Student",
  // });

  if (attendance) {
    return res.json(new APIResponse(200, attendance));
  } else {
    res.status(400);
    throw new Error("Attendance not found");
  }
});

// @desc   Mark attendance
// @route  POST /api/v1/attendance
// @access Private
const markAttendance = asyncHandler(
  async (req: Request, res: Response): Promise<any> => {
    console.log("RequestId", req.user);
    const {
      subject,
      group,
      date,
      teacher,
      startTime,
      endTime,
      attendanceRecords,
    } = req.body;

    if (
      [subject, group, date, startTime, endTime].some(
        (field) => field?.trim() === ""
      )
    ) {
      res.status(400);
      throw new Error("All fields are required");
    }

    const isAttendanceMarked = await Attendance.findOne({
      group,
      subject,
      date,
    });

    if (isAttendanceMarked) {
      res.status(409);
      throw new Error("Attendance is already marked");
    }

    const attendance = new Attendance({
      subject,
      group,
      teacher,
      date,
      startTime,
      endTime,
      records: attendanceRecords,
    });

    await attendance.save();
    return res.json(new APIResponse(200, "Attendance marked successfully"));
  }
);

export { getAttendance, markAttendance };
