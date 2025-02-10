import { format } from "date-fns";
import ExcelJS from "exceljs";
import path from "path";
import { Attendance, IAttendance } from "../../models/attendance.model";
import { Course } from "../../models/course.model";
import { Group } from "../../models/group.model";
import { IStudent, Student } from "../../models/student.model";
import { asyncHandler } from "../../utils/asyncHandler";

interface AttendanceAccumulator {
  [key: `week${number}`]: number;
}

const getCourseReport = asyncHandler(async (req, res, next) => {
  const { group: groupId } = req.query;
  if (!groupId) {
    res.status(400);
    throw new Error("Group is required");
  }

  const students: IStudent[] = await Student.find({ group: groupId })
    .populate({
      path: "notes",
      model: "Note",
      select: "note",
    })
    .lean();

  const group = await Group.findById(groupId).lean();
  const course = await Course.findById(group?.course);

  const attendanceRecords: IAttendance[] = await Attendance.find({
    group: groupId,
  }).lean();

  function getWeekNumber(date: Date, startDate: Date): number {
    const start = new Date(startDate).getTime(); // Convert startDate to timestamp
    const currentDate = new Date(date).getTime(); // Convert date to timestamp
    const diffInDays = Math.floor(
      (currentDate - start) / (1000 * 60 * 60 * 24)
    ); // Calculate difference in days
    return Math.floor(diffInDays / 7) + 1; // Calculate week number
  }

  const studentAttendance = students.map((student: IStudent) => {
    return {
      student_id: student._id,
      studentId: student.studentId,
      studentFirstName: student.firstName,
      studentLastName: student.lastName,
      weeklyAttendance: Array(12)
        .fill(0)
        .map(() => ({ present: 0, total: 0 })),
      overallAttendance: { present: 0, total: 0 },
      comments:
        student.notes && student.notes.length > 0
          ? student.notes.reduce((acc, note) => {
              return acc + `${note.note}, `;
            }, "")
          : "",
    };
  });

  const cohortStartDate = new Date(course?.cohortStartDate!);

  attendanceRecords.forEach((record) => {
    const weekNumber = getWeekNumber(record.date, cohortStartDate);
    if (weekNumber < 1 || weekNumber > 12) return; // Ignore records outside the 12-week period

    record.records.forEach((attendance) => {
      const student: any = studentAttendance.find(
        (s) => s.student_id.toString() === attendance.studentId.toString()
      );

      if (student) {
        student.weeklyAttendance[weekNumber - 1].total++;
        student.overallAttendance.total++;
        if (attendance.status === "present") {
          student.weeklyAttendance[weekNumber - 1].present++;
          student.overallAttendance.present++;
        }
      }
    });
  });

  const reportData = studentAttendance.map((student) => ({
    studentId: student.studentId,
    studentFirstName: student.studentFirstName,
    studentLastName: student.studentLastName,
    weeklyAttendance: student.weeklyAttendance.map((week) => ({
      percentage:
        week.total > 0
          ? ((week.present / week.total) * 100).toFixed(2)
          : "0.00",
    })),
    overallAttendance: (
      (student.overallAttendance.present / student.overallAttendance.total) *
      100
    ).toFixed(2),
    comments: student.comments,
  }));

  // Generate Excel file
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Attendance Report");

  // Add headers
  worksheet.columns = [
    { header: "Student ID", key: "studentId", width: 10 },
    { header: "Student Name", key: "studentName", width: 20 },
    ...Array.from({ length: 12 }, (_, i) => ({
      header: `Week ${i + 1} (%)`,
      key: `week${i + 1}`,
      width: 15,
    })),
    { header: "Overall Attendance (%)", key: "overallAttendance", width: 20 },
    { header: "Comments", key: "comments" },
  ];

  // Add rows
  reportData.forEach((data) => {
    worksheet.addRow({
      studentId: data.studentId,
      studentName: `${data.studentFirstName} ${data.studentLastName}`,
      ...data.weeklyAttendance.reduce<AttendanceAccumulator>(
        (acc, week, index) => {
          acc[`week${index + 1}`] = Number(week.percentage);
          return acc;
        },
        {}
      ),
      overallAttendance: data.overallAttendance,
      comments: data.comments,
    });
  });

  // Add a chart
  //   const chart = worksheet.addChart({
  //     type: "bar",
  //     title: "Overall Attendance",
  //     data: {
  //       labels: reportData.map(
  //         (data) => `${data.studentFirstName} ${data.studentLastName}`
  //       ),
  //       datasets: [
  //         {
  //           values: reportData.map((data) => parseFloat(data.overallAttendance)),
  //         },
  //       ],
  //     },
  //   });
  //   worksheet.addChart(chart);

  // Save the file
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename=AttendanceReport_${groupId}.xlsx`
  );

  // Stream the workbook to the client
  await workbook.xlsx.write(res);
  res.end();
});

const getCourseWithGroupsReport = asyncHandler(async (req, res, next) => {
  const { courseId } = req.query;
  if (!courseId) {
    res.status(400);
    throw new Error("Course ID is required");
  }

  const course = await Course.findById(courseId).lean();

  if (!course) {
    res.status(404);
    throw new Error("Course not found");
  }
  console.log("course", course);
  const groups = await Group.find({ course: courseId }).lean();
  console.log("group", groups);

  const workbook = new ExcelJS.Workbook();

  const imagePath = path.join(
    __dirname,
    "../../../public",
    "temp",
    "logo512.png"
  );

  const logoId = workbook.addImage({ filename: imagePath, extension: "png" });

  // Loop through each group and create a sheet
  for (const [index, group] of groups.entries()) {
    const groupId = group._id;

    // Fetch students in the group
    const students: IStudent[] = await Student.find({ group: groupId })
      .populate({
        path: "notes",
        model: "Note",
        select: "note",
      })
      .lean();

    // Fetch attendance records for the group
    const attendanceRecords: IAttendance[] = await Attendance.find({
      group: groupId,
    }).lean();
    console.log("attendanceRecords", attendanceRecords);
    // Function to calculate week number
    function getWeekNumber(date: Date, startDate: Date): number {
      const start = new Date(startDate).getTime();
      const currentDate = new Date(date).getTime();
      const diffInDays = Math.floor(
        (currentDate - start) / (1000 * 60 * 60 * 24)
      );
      return Math.floor(diffInDays / 7) + 1;
    }

    // Initialize student attendance data
    const studentAttendance = students.map((student: IStudent) => {
      return {
        student_id: student._id,
        studentId: student.studentId,
        studentFirstName: student.firstName,
        studentLastName: student.lastName,
        weeklyAttendance: Array(12)
          .fill(0)
          .map(() => ({ present: 0, total: 0 })),
        overallAttendance: { present: 0, total: 0 },
        comments:
          student.notes && student.notes.length > 0
            ? student.notes.reduce((acc, note) => {
                return acc + `${note.note}, `;
              }, "")
            : "",
      };
    });
    console.log("studentAttendance", studentAttendance);
    const cohortStartDate = new Date(course.cohortStartDate);

    // Populate attendance data
    attendanceRecords.forEach((record) => {
      const weekNumber = getWeekNumber(record.date, cohortStartDate);
      if (weekNumber < 1 || weekNumber > 12) return;

      record.records.forEach((attendance) => {
        const student: any = studentAttendance.find(
          (s) => s.student_id.toString() === attendance.studentId.toString()
        );

        if (student) {
          student.weeklyAttendance[weekNumber - 1].total++;
          student.overallAttendance.total++;
          if (attendance.status === "present") {
            student.weeklyAttendance[weekNumber - 1].present++;
            student.overallAttendance.present++;
          }
        }
      });
    });

    // Prepare report data for the group
    const reportData = studentAttendance.map((student) => ({
      studentId: student.studentId,
      studentFirstName: student.studentFirstName,
      studentLastName: student.studentLastName,
      weeklyAttendance: student.weeklyAttendance.map((week) => ({
        percentage:
          week.total > 0
            ? ((week.present / week.total) * 100).toFixed(2)
            : "0.00",
      })),
      overallAttendance: Number(
        (
          (student.overallAttendance.present /
            student.overallAttendance.total) *
          100
        ).toFixed(2)
      ),
      comments: student.comments,
    }));
    console.log("reportData", reportData);
    // Add a new worksheet for the group
    const worksheet = workbook.addWorksheet(
      `Group ${group?.name?.replaceAll("/", "_")}-${index}`
    );

    worksheet.addImage(logoId, {
      tl: { col: 10, row: 0 },
      br: { col: 12, row: 2 },
    });

    // Add headers
    worksheet.columns = [
      {
        header: "Student ID",
        key: "studentId",
        width: 10,
      },
      {
        header: "Student Name",
        key: "studentName",
        width: 20,
      },
      ...Array.from({ length: 12 }, (_, i) => ({
        header: `Week ${i + 1} (%)`,
        key: `week${i + 1}`,
        width: 15,
      })),
      {
        header: "Overall Attendance (%)",
        key: "overallAttendance",
        width: 20,
      },
      {
        header: "Comments",
        key: "comments",
      },
    ];

    const courseRow = worksheet.insertRow(1, [`Course: ${course.name}`]);
    const groupRow = worksheet.insertRow(2, [`Group: ${group.name}`]);
    const generatedAtRow = worksheet.insertRow(3, [
      `Generated At: ${format(new Date(), "d MMMM yyyy, HH:mm")}`,
    ]);

    courseRow.eachCell((cell) => (cell.font = { bold: true }));
    groupRow.eachCell((cell) => (cell.font = { bold: true }));
    generatedAtRow.eachCell((cell) => (cell.font = { bold: true }));

    worksheet.mergeCells("A1:E1");
    // Add rows
    reportData.forEach((data) => {
      worksheet.addRow({
        studentId: data.studentId,
        studentName: `${data.studentFirstName} ${data.studentLastName}`,
        ...data.weeklyAttendance.reduce<AttendanceAccumulator>(
          (acc, week, index) => {
            acc[`week${index + 1}`] = Number(week.percentage);
            return acc;
          },
          {}
        ),
        overallAttendance: isNaN(data.overallAttendance)
          ? 0
          : data.overallAttendance,
        comments: data.comments,
      });
    });

    const weeklyAverages = Array(12).fill(0);

    reportData.forEach((data) => {
      data.weeklyAttendance.forEach((week, index) => {
        weeklyAverages[index] += Number(week.percentage);
      });
    });

    weeklyAverages.forEach((sum, index) => {
      weeklyAverages[index] = (sum / reportData.length).toFixed(2);
    });

    const summaryRow = worksheet.addRow({
      studentId: "Average",
      studentName: "",
      ...weeklyAverages.reduce((acc, avg, index) => {
        acc[`week${index + 1}`] = Number(avg);
        return acc;
      }, {}),
      overallAttendance: "",
      comments: "",
    });

    // Style the summary row
    summaryRow.eachCell((cell) => {
      cell.font = { bold: true };
    });
  }

  // Set response headers
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename=CourseReport_${courseId}.xlsx`
  );

  // Stream the workbook to the client
  await workbook.xlsx.write(res);
  res.end();
});

// @desc Create Excel file with
const getCourseWithSubjectReport = asyncHandler(async (req, res, next) => {
  const { courseId } = req.query;
  if (!courseId) {
    res.status(400);
    throw new Error("Course ID is required");
  }

  // Fetch the course and all groups associated with it
  const course = await Course.findById(courseId).lean();
  if (!course) {
    res.status(404);
    throw new Error("Course not found");
  }

  const groups = await Group.find({ course: courseId }).lean();

  // Create a new workbook
  const workbook = new ExcelJS.Workbook();

  // Loop through each group and create a sheet
  for (const [index, group] of groups.entries()) {
    const groupId = group._id;

    // Fetch attendance records for the group
    const attendanceRecords: IAttendance[] = await Attendance.find({
      group: groupId,
    })
      .populate({ path: "subject", model: "Subject", select: "name code" }) // Populate subject details
      .lean();

    // Function to calculate week number
    function getWeekNumber(date: Date, startDate: Date): number {
      const start = new Date(startDate).getTime();
      const currentDate = new Date(date).getTime();
      const diffInDays = Math.floor(
        (currentDate - start) / (1000 * 60 * 60 * 24)
      );
      return Math.floor(diffInDays / 7) + 1;
    }

    // Initialize subject attendance data
    const subjectAttendance: Record<string, any> = {};

    attendanceRecords.forEach((record: any) => {
      const weekNumber = getWeekNumber(
        record.date,
        new Date(course.cohortStartDate)
      );
      if (weekNumber < 1 || weekNumber > 12) return; // Ignore records outside the 12-week period

      const subjectId = record.subject._id.toString();
      const subjectName = record.subject.code; // Assuming the subject has a `name` field

      if (!subjectAttendance[subjectId]) {
        subjectAttendance[subjectId] = {
          subjectName,
          weeks: Array(12)
            .fill(0)
            .map(() => ({ present: 0, total: 0 })),
        };
      }

      record.records.forEach((attendance: any) => {
        subjectAttendance[subjectId].weeks[weekNumber - 1].total++;
        if (attendance.status === "present") {
          subjectAttendance[subjectId].weeks[weekNumber - 1].present++;
        }
      });
    });

    // Add a new worksheet for the group
    const worksheet = workbook.addWorksheet(
      `Group ${group?.name?.replaceAll("/", "_")}-${index}`
    );

    // Add headers
    worksheet.columns = [
      {
        header: "Subject",
        key: "subject",
        width: 20,
      },
      ...Array.from({ length: 12 }, (_, i) => ({
        header: `Week ${i + 1} (%)`,
        key: `week${i + 1}`,
        width: 15,
      })),
    ];

    const courseRow = worksheet.insertRow(1, [`Course: ${course.name}`]);
    const groupRow = worksheet.insertRow(2, [`Group: ${group.name}`]);
    const generatedAtRow = worksheet.insertRow(3, [
      `Generated At: ${format(new Date(), "d MMMM yyyy, HH:mm")}`,
    ]);
    courseRow.eachCell((cell) => (cell.font = { bold: true }));
    groupRow.eachCell((cell) => (cell.font = { bold: true }));
    generatedAtRow.eachCell((cell) => (cell.font = { bold: true }));

    worksheet.mergeCells("A1:E1");

    // Add rows for each subject
    Object.values(subjectAttendance).forEach((subject) => {
      const row: any = {
        subject: subject.subjectName,
      };

      subject.weeks.forEach((week: any, index: number) => {
        row[`week${index + 1}`] =
          week.total > 0
            ? ((week.present / week.total) * 100).toFixed(2)
            : "0.00";
      });

      worksheet.addRow(row);
    });
  }

  // Set response headers
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );

  res.setHeader(
    "Content-Disposition",
    `attachment; filename=SubjectAttendanceReport_${courseId}.xlsx`
  );

  // Stream the workbook to the client
  await workbook.xlsx.write(res);
  res.end();
});
export {
  getCourseReport,
  getCourseWithGroupsReport,
  getCourseWithSubjectReport,
};
