import { AttendanceRecord } from "../@types/attendanceRecord";
import { Attendance } from "../models/attendance.model";
import { Student } from "../models/student.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
import { Request, Response, NextFunction } from "express";

const getAttendance = asyncHandler(async (req, res): Promise<any> => {
  const { date, subject, group } = req.body;

  const isAttendanceMarked = await Attendance.findOne({ group, subject, date });
  console.log("isAttendanceMarked", isAttendanceMarked);
  if (isAttendanceMarked) {
    const response = {
      attendanceStatus: "Marked",
    };
    return res.json(new APIResponse(200, response));
  }

  const students = await Student.find({ group });
  const updatedStudents = students.map((student) => ({
    id: student._id,
    studentName: `${student.firstName} ${student.lastName}`,
    studentId: student.studentId,
    group: student.group,
  }));

  console.log(updatedStudents);
  const response = {
    students: updatedStudents,
    attendanceStatus: "Pending",
  };
});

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
