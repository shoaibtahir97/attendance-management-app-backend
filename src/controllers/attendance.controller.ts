import { AttendanceRecord } from "../@types/attendanceRecord";
import { Attendance } from "../models/attendance.model";
import { Student } from "../models/student.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";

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

const markAttendance = asyncHandler(async (req, res): Promise<any> => {
  const { subject, group, teacher, date, attendanceRecords } = req.body;

  const isAttendanceMarked = await Attendance.findOne({ group, subject, date });

  if (isAttendanceMarked) {
    res.status(409);
    throw new Error("Attendance is already marked");
  }

  const attendanceWithMissingStatus = attendanceRecords.filter(
    (attendanceRecord: AttendanceRecord) => {
      attendanceRecord.reason !== "present" && attendanceRecord.reason === "";
    }
  );

  if (attendanceWithMissingStatus.length > 0) {
    const studentNames: string[] = attendanceWithMissingStatus.map(
      (item: AttendanceRecord) =>
        Student.find({ _id: item.studentId }, { firstName: 1, _id: 0 })
    );
    res.status(400);
    throw new Error(
      `Absence reason is missing for following students: \n ${studentNames.join(",")}`
    );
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

export { getAttendance, markAttendance };
