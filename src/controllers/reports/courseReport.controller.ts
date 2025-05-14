import { differenceInDays, format, isEqual } from "date-fns";
import dayjs from "dayjs";
import ExcelJS, { Anchor } from "exceljs";
import path from "path";
import { ICourse } from "../../@types/course";
import { Attendance, IAttendance } from "../../models/attendance.model";
import { Course } from "../../models/course.model";
import { Group } from "../../models/group.model";
import { IStudent, Student } from "../../models/student.model";
import { APIResponse } from "../../utils/APIResponse";
import { asyncHandler } from "../../utils/asyncHandler";
import { getWeekNumber } from "../../utils/formatDateTime";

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
  const course: any = await Course.findById(group?.course);

  const attendanceRecords: IAttendance[] = await Attendance.find({
    group: groupId,
  }).lean();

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

  const cohortStartDate = new Date(
    course?.semesters[0]?.startDate! ?? course.cohortStartDate
  );

  attendanceRecords.forEach((record) => {
    const weekNumber = getWeekNumber(record.date, cohortStartDate);
    if (weekNumber < 1 || weekNumber > 12) return; // Ignore records outside the 12-week period

    record.records.forEach((attendance) => {
      const student: any = studentAttendance.find(
        (s) => s.student_id.toString() == attendance.studentId.toString()
      );

      if (student) {
        student.weeklyAttendance[weekNumber - 1].total++;
        student.overallAttendance.total++;
        if (attendance.status === "present") {
          student.weeklyAttendance[weekNumber - 1].present++;
          student.overallAttendance.present++;
        }
        if (attendance.reason) {
          student.comments += `${student.comments ? ",\n" : ""} ${attendance.reason}`;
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

  res.json(new APIResponse(200, reportData));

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

  // // Save the file
  // res.setHeader(
  //   "Content-Type",
  //   "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  // );
  // res.setHeader(
  //   "Content-Disposition",
  //   `attachment; filename=AttendanceReport_${groupId}.xlsx`
  // );

  // // Stream the workbook to the client
  // await workbook.xlsx.write(res);
  // res.end();
});

const getCourseWithGroupsReport = asyncHandler(async (req, res, next) => {
  const { courseId } = req.query;
  if (!courseId) {
    res.status(400);
    throw new Error("Course ID is required");
  }

  const course = (await Course.findById(courseId).lean()) as ICourse;
  if (!course) {
    res.status(404);
    throw new Error("Course not found");
  }

  const totalWeeks = Math.ceil(
    differenceInDays(
      course?.semesters[0]?.endDate!,
      course?.semesters[0]?.startDate!
    ) / 7
  );

  console.log("totalWeeks", totalWeeks);
  // Function to identify break weeks
  const getBreakWeeks = (semester: any, totalWeeks: number) => {
    const breakWeeks: { [key: number]: string } = {};

    if (!semester.breaks || semester.breaks.length === 0) {
      return breakWeeks;
    }

    const semesterStart = new Date(semester.startDate);

    semester.breaks.forEach((brk: any) => {
      const breakStart = new Date(brk.startDate);
      const breakEnd = new Date(brk.endDate);

      for (let week = 1; week <= totalWeeks; week++) {
        const weekStart = new Date(semesterStart);
        weekStart.setDate(weekStart.getDate() + (week - 1) * 7);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);

        if (weekStart <= breakEnd && weekEnd >= breakStart) {
          breakWeeks[week] =
            `${brk.reason} ${isEqual(new Date(brk.startDate), new Date(brk.endDate)) ? `${format(brk.startDate, "dd-MM-yyyy")} ` : `(${format(brk.startDate, "dd-MM-yyyy")} to ${format(brk.endDate, "dd-MM-yyyy")} )`}`;
        }
      }
    });

    return breakWeeks;
  };

  const breakWeeks = getBreakWeeks(course.semesters[0], totalWeeks);

  const groups = await Group.find({ course: courseId }).lean();
  const groupIds = groups.map((group) => group._id);
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(`${course.name}`);

  // Add logo
  const imagePath = path.join(
    __dirname,
    "../../../../public",
    "temp",
    "scl_logo_ai.png"
  );

  const logoId = workbook.addImage({
    filename: imagePath,
    extension: "png",
  });

  worksheet.addImage(logoId, {
    tl: { col: 0.5, row: 0.5 } as Anchor,
    br: { col: 5.5, row: 3 } as Anchor,
  });

  // Add course information
  worksheet.addRow([`Course: ${course.name}`]).eachCell((cell) => {
    cell.font = { bold: true };
  });

  worksheet
    .addRow([`Generated At: ${format(new Date(), "d MMMM yyyy, HH:mm")}`])
    .eachCell((cell) => {
      cell.font = { bold: true };
    });

  worksheet.addRow([]);
  worksheet.addRow([`Foundation Year: First Semester`]).eachCell((cell) => {
    cell.font = { bold: true };
  });
  worksheet.addRow([]);
  worksheet.addRow([]);

  // Helper function to get week dates
  function getWeekDates(startDate: Date, endDate: Date, weekNumber: number) {
    const start = new Date(startDate);
    start.setDate(start.getDate() + (weekNumber - 1) * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return {
      start: format(start, "dd-MM-yyyy"),
      end:
        end > endDate
          ? format(endDate, "dd-MM-yyyy")
          : format(end, "dd-MM-yyyy"),
    };
  }

  // Create week headers with break information
  const weekHeaders = Array.from({ length: totalWeeks }, (_, i) => {
    const weekNum = i + 1;
    const weekDates = getWeekDates(
      course?.semesters[0]?.startDate!,
      course.semesters[0]?.endDate!,
      weekNum
    );

    if (breakWeeks[weekNum]) {
      return `Week ${weekNum} (${weekDates.start} To ${weekDates.end}) BREAK: ${breakWeeks[weekNum]}`;
    }
    return `Week ${weekNum} (${weekDates.start} To ${weekDates.end})`;
  });

  // Set up worksheet headers
  worksheet.getRow(10).values = [
    "Student ID",
    "Student Name",
    ...weekHeaders,
    "Overall Attendance (%)",
    "Authorized/Unauthorized",
    "Intervention 1",
    "Intervention 2",
    "Intervention 3",
  ];

  worksheet.getRow(10).font = { bold: true };
  worksheet.getRow(10).alignment = { horizontal: "center" };

  // Style break week headers
  worksheet.getRow(10).eachCell((cell, colNumber) => {
    if (colNumber > 2 && cell.value?.toString().includes("BREAK")) {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFCCCC" }, // Light red background
      };
    }
  });

  // Set column widths
  worksheet.columns = [
    { key: "studentId", width: 10 },
    { key: "studentName", width: 20 },
    ...Array.from({ length: totalWeeks }, (_, i) => ({
      key: `week${i + 1}`,
      width: 30,
    })),
    { key: "overallAttendance", width: 20 },
    { key: "comments", width: 30 },
    { key: "intervention1", width: 20 },
    { key: "intervention2", width: 20 },
    { key: "intervention3", width: 20 },
  ];

  worksheet.mergeCells("A1:E1");

  // Get student and attendance data
  const students: IStudent[] = await Student.find({
    courseName: courseId,
    isActive: true,
  })
    .populate({ path: "notes", model: "Note", select: "note createdAt" })
    .populate({
      path: "numOfWarningLettersIssued",
      model: "WarningLetter",
      select: "type",
    })
    .lean();

  const attendanceRecords: IAttendance[] = await Attendance.find({
    group: { $in: groupIds },
  }).lean();

  const attendanceMap = new Map<string, IAttendance[]>();

  attendanceRecords.forEach((record) => {
    record.records.forEach((attendance) => {
      const studentId = attendance.studentId.toString();
      if (!attendanceMap.has(studentId)) {
        attendanceMap.set(studentId, []);
      }
      attendanceMap.get(studentId)?.push(record);
    });
  });

  // Calculate student attendance
  const studentAttendance = students.map((student) => {
    const studentId = student._id.toString();
    const records = attendanceMap.get(studentId) || [];

    const weeklyAttendance = Array(totalWeeks)
      .fill(0)
      .map(() => ({ present: 0, total: 0 }));

    let overallAttendance = { present: 0, total: 0 };

    let attendanceReasons = "";
    let firstInterventions = "";
    let secondInterventions = "";
    let thirdInterventions = "";

    records.forEach((record) => {
      const weekNumber = getWeekNumber(
        record.date,
        course?.semesters[0]?.startDate!
      );

      // Skip if it's a break week or invalid week
      if (weekNumber < 1 || weekNumber > totalWeeks) {
        return;
      }

      const attendance = record.records.find(
        (r) => r.studentId.toString() === studentId
      );

      if (attendance) {
        const weekIndex = weekNumber - 1;

        if (!weeklyAttendance[weekIndex]) {
          console.warn(`Skipping record with invalid week index: ${weekIndex}`);
          return;
        }

        weeklyAttendance[weekIndex].total++;
        overallAttendance.total++;

        if (attendance.status === "present") {
          weeklyAttendance[weekIndex].present++;
          overallAttendance.present++;
        }
        if (attendance.reason) {
          attendanceReasons += `${attendanceReasons ? ",\n" : ""} ${`${attendance.reason}(${format(record.date, "dd MMM yyyy p")})`}`;
        }
        if (attendance.thirdIntervention) {
          thirdInterventions += `${thirdInterventions ? ",\n" : ""} ${`${attendance.thirdIntervention}(${format(record.date, "dd MMM yyyy p")})`}`;
        }

        if (attendance.secondIntervention) {
          secondInterventions += `${secondInterventions ? ",\n" : ""} ${`${attendance.secondIntervention}(${format(record.date, "dd MMM yyyy p")})`}`;
        }
        if (attendance.firstIntervention) {
          firstInterventions += `${firstInterventions ? ",\n" : ""} ${`${attendance.firstIntervention}(${format(record.date, "dd MMM yyyy p")})`}`;
        }
      }
    });

    return {
      studentId: student.studentId,
      group: student.group,
      studentName: `${student.firstName} ${student.lastName}`,
      weeklyAttendance: weeklyAttendance.map((week, index) => {
        return {
          percentage:
            week.total > 0
              ? ((week.present / week.total) * 100).toFixed(2)
              : "0.00",
        };
      }),
      overallAttendance: Number(
        overallAttendance.total > 0
          ? (
              (overallAttendance.present / overallAttendance.total) *
              100
            ).toFixed(2)
          : 0
      ),
      comments: `${student.notes?.reduce(
        (acc, note) =>
          acc +
          `${note.note}[${dayjs(note.createdAt).format("DD MMM YYYY, HH:mm")}], `,
        ""
      )} ${attendanceReasons ? `\n${attendanceReasons}` : ""}`,

      interventions: [
        firstInterventions,
        secondInterventions,
        thirdInterventions,
      ],
    };
  });

  // Group students by their groups
  const groupAttendanceMap = new Map<string, typeof studentAttendance>();
  studentAttendance.forEach((student) => {
    const groupId = student.group.toString();
    if (!groupAttendanceMap.has(groupId)) {
      groupAttendanceMap.set(groupId, []);
    }
    groupAttendanceMap.get(groupId)?.push(student);
  });

  // Add data to the worksheet grouped by group
  groups.forEach((group) => {
    const groupId = group._id.toString();
    const studentsInGroup = groupAttendanceMap.get(groupId) || [];

    // Add group name row
    worksheet.addRow([`Group: ${group.name}`]).eachCell((cell) => {
      cell.font = { bold: true };
    });

    // Add rows for each student in the group
    studentsInGroup.forEach((student) => {
      const rowData: any = {
        studentId: student.studentId,
        studentName: student.studentName,
      };

      // Add weekly attendance data
      for (let week = 1; week <= totalWeeks; week++) {
        rowData[`week${week}`] =
          student?.weeklyAttendance[week - 1]?.percentage;
      }

      // Add other columns
      rowData.overallAttendance = student.overallAttendance;
      rowData.comments = student.comments;
      rowData.intervention1 = student.interventions[0] || "";
      rowData.intervention2 = student.interventions[1] || "";
      rowData.intervention3 = student.interventions[2] || "";

      worksheet.addRow(rowData);
    });

    // Add an empty row after each group's data
    worksheet.addRow([]);
  });

  // Set response headers and send the file
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename=${course.name}_attendance_report.xlsx`
  );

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
  const course: any = await Course.findById(courseId).lean();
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

    // Initialize subject attendance data
    const subjectAttendance: Record<string, any> = {};

    attendanceRecords.forEach((record: any) => {
      const weekNumber = getWeekNumber(
        record.date,
        new Date(course?.semesters[0]?.startDate)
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
