import dayjs from "dayjs";
import { Request, Response } from "express";
import { Attendance } from "../models/attendance.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";

// @desc   Fetch marked attendance
// @route  GET /api/v1/attendance
// @access Private
const getAttendance = asyncHandler(async (req, res): Promise<any> => {
  const { date, subject, group } = req.query;

  if (!date) {
    res.status(400);
    throw new Error("Date is required");
  }

  const parsedDate = new Date(date as string);

  if (isNaN(parsedDate.getTime())) {
    res.status(400);
    throw new Error("Invalid date format");
  }

  const startOfDay = new Date(parsedDate.setHours(0, 0, 0, 0));
  const endOfDay = new Date(parsedDate.setHours(23, 59, 59, 999));

  const attendance = await Attendance.findOne({
    group,
    subject,
    date: {
      $gte: startOfDay,
      $lt: endOfDay,
    },
  })
    .populate({
      path: "records.studentId",
      select: "firstName lastName studentId repeatingSubjects",
      model: "Student",
    })
    .lean();

  if (attendance) {
    const updatedAttendance = {
      ...attendance,
      records: attendance.records.map((record: any) => ({
        ...record,
        studentId: {
          firstName: record.studentId.firstName,
          lastName: record.studentId.lastName,
          studentId: record.studentId.studentId,
          _id: record.studentId._id,
          isRepeating: record?.studentId?.repeatingSubjects?.some(
            (repSub: any) =>
              String(repSub.subject) === String(subject) &&
              repSub.hasPassed === false
          ),
        },
      })),
    };

    return res.json(new APIResponse(200, updatedAttendance));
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
    const { role } = req.user;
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
    if (
      isAttendanceMarked &&
      role === "teacher" &&
      dayjs(date).isSame(dayjs(), "D")
    ) {
      await Attendance.findOneAndUpdate(
        { _id: isAttendanceMarked._id },
        {
          subject,
          group,
          teacher,
          date,
          startTime,
          endTime,
          records: attendanceRecords,
        },
        { new: true }
      );
      return res.json(new APIResponse(200, "Attendance updated successfully"));
      // res.status(409);
      // throw new Error("Attendance is already marked");
    } else if (isAttendanceMarked && role === "admin") {
      await Attendance.findOneAndUpdate(
        { _id: isAttendanceMarked._id },
        {
          subject,
          group,
          teacher,
          date,
          startTime,
          endTime,
          records: attendanceRecords,
        },
        { new: true }
      );
      return res.json(new APIResponse(200, "Attendance updated successfully"));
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
    return res.json(
      new APIResponse(200, null, "Attendance marked successfully")
    );
  }
);

// @desc   Delete attendance
// @route  DELETE /api/v1/attendance/:id
// @access Private/Admin

const deleteAttendance = asyncHandler(async (req, res) => {
  const deletedAttendance = await Attendance.findByIdAndDelete(req.params.id, {
    new: true,
  });

  if (!deletedAttendance) {
    res.status(400);
    throw new Error("Attendance not found");
  }
  res.json(new APIResponse(200, null, "Attendance reset successfully"));
});

export { deleteAttendance, getAttendance, markAttendance };
