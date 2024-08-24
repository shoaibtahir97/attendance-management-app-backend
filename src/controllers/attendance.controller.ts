import { AttendanceRecord } from "../@types/attendanceRecord";
import { Attendance } from "../models/attendance.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";

const markAttendance = asyncHandler(async (req, res): Promise<any> => {
  const { subject, group, teacher, date, attendanceRecords } = req.body;

  const isAttendanceMarked = Attendance.find({ group, subject, date });

  if (!!isAttendanceMarked) {
    res.status(409);
    throw new Error("Attendance is already marked");
  }
  const attendancePromises = attendanceRecords.map(
    async (attendanceRecord: AttendanceRecord) => {
      const attendance = new Attendance({
        student: attendanceRecord.studentId,
        subject,
        group,
        teacher,
        date,
        status: attendanceRecord.status,
        ...(attendanceRecord.status !== "present"
          ? { reason: attendanceRecord.reason }
          : { reason: undefined }),
      });
      console.log("attendance", attendance);
      await attendance.save();
    }
  );
  console.log("attendancePromises", attendancePromises);
  await Promise.all(attendancePromises);

  return res.json(new APIResponse(200, "Attendance marked successfully"));
});

export default markAttendance;
