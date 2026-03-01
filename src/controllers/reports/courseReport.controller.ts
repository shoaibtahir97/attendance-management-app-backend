import { differenceInDays, endOfDay, format, startOfDay } from "date-fns";
import dayjs from "dayjs";
import isBetween from "dayjs/plugin/isBetween";
import isSameOrAfter from "dayjs/plugin/isSameOrAfter";
import isSameOrBefore from "dayjs/plugin/isSameOrBefore";
import { Anchor, default as ExcelJS } from "exceljs";
import mongoose from "mongoose";
import path from "path";
import { ICourse } from "../../@types/course";
import { ICourseReport } from "../../@types/reports/courseReport";
import { FailedStudents } from "../../@types/reports/failedStudentsReport";
import { Attendance, IAttendance } from "../../models/attendance.model";
import { Course } from "../../models/course.model";
import { Group } from "../../models/group.model";
import { IStudent, Student } from "../../models/student.model";
import { ISubject } from "../../models/subject.model";
import { APIResponse } from "../../utils/APIResponse";
import { asyncHandler } from "../../utils/asyncHandler";
import { getWeekNumber } from "../../utils/formatDateTime";
import {
  generateSheetName,
  getBreakWeeks,
  getWeekDates,
} from "../../utils/getWeekDates";
import { reportColors } from "../../utils/reportColors";

dayjs.extend(isBetween);
dayjs.extend(isSameOrBefore);
dayjs.extend(isSameOrAfter);

interface AttendanceAccumulator {
  [key: `week${number}`]: number;
}

const getCourseReport = asyncHandler(async (req, res, next) => {
  const { group: groupId } = req.query;

  if (!groupId) {
    res.status(400);
    throw new Error("Group is required");
  }

  const students: IStudent[] = await Student.find({
    group: groupId,
    status: "active",
  })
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

  const groups = await Group.find({ course: courseId }).lean();
  const groupIds = groups.map((group) => group._id);

  // Get student and attendance data
  const students: IStudent[] = await Student.find({
    courseName: courseId,
    status: "active",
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

  const workbook = new ExcelJS.Workbook();

  for (const [index, semester] of course.semesters.entries()) {
    const totalWeeks = Math.ceil(
      differenceInDays(semester?.endDate!, semester?.startDate!) / 7
    );

    const breakWeeks = getBreakWeeks(semester, totalWeeks);

    const sheetName = generateSheetName(
      course.name,
      semester.semester,
      semester.year,
      index
    );

    const worksheet = workbook.addWorksheet(sheetName);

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

    worksheet.addRow([`Course: ${course.name}`]).eachCell((cell) => {
      cell.font = { bold: true };
    });

    // Add course information

    worksheet
      .addRow([`Generated At: ${format(new Date(), "d MMMM yyyy, HH:mm")}`])
      .eachCell((cell) => {
        cell.font = { bold: true };
      });

    worksheet.addRow([]);
    worksheet
      .addRow([`${semester.year} Year: ${semester.semester} Semester`])
      .eachCell((cell) => {
        cell.font = { bold: true };
      });

    worksheet.addRow([]);
    worksheet.addRow([]);

    // Create week headers with break information
    const weekHeaders = Array.from({ length: totalWeeks }, (_, i) => {
      const weekNum = i + 1;
      const weekDates = getWeekDates(
        semester?.startDate!,
        semester?.endDate!,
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
        const weekNumber = getWeekNumber(record.date, semester?.startDate!);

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
            console.warn(
              `Skipping record with invalid week index: ${weekIndex}`
            );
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
  }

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

const getCourseWithSubjectReport = asyncHandler(async (req, res, next) => {
  const { courseId } = req.query;
  if (!courseId || typeof courseId !== "string") {
    res.status(400);
    throw new Error("Course ID is required");
  }

  const course = await Course.findById(courseId).lean();
  if (!course) {
    res.status(404);
    throw new Error("Course not found");
  }

  const groups = await Group.find({ course: courseId }).lean();
  const workbook = new ExcelJS.Workbook();

  for (const [index, semester] of course.semesters.entries()) {
    const semesterStart = new Date(semester.startDate);
    const semesterEnd = new Date(semester.endDate);
    const totalWeeks = Math.ceil(
      differenceInDays(semesterEnd, semesterStart) / 7
    );
    const breakWeeks = getBreakWeeks(semester, totalWeeks);

    const sheetName = generateSheetName(
      course.name,
      semester.semester,
      semester.year,
      index
    );

    const summarySheet = workbook.addWorksheet(sheetName);

    const logoPath = path.join(
      __dirname,
      "../../../../public/temp",
      "scl_logo_ai.png"
    );

    const logoId = workbook.addImage({
      filename: logoPath,
      extension: "png",
    });

    summarySheet.addImage(logoId, {
      tl: { col: 0.5, row: 0.5 } as Anchor,
      br: { col: 5.5, row: 3 } as Anchor,
    });

    summarySheet
      .addRow([`Course: ${course.name}`])
      .eachCell((cell) => (cell.font = { bold: true }));
    summarySheet
      .addRow([`Generated At: ${format(new Date(), "d MMMM yyyy, HH:mm")}`])
      .eachCell((cell) => (cell.font = { bold: true }));

    summarySheet.addRow([]);
    summarySheet
      .addRow([`${semester.year} Year: ${semester.semester} Semester`])
      .eachCell((cell) => (cell.font = { bold: true }));
    summarySheet.addRow([]);
    summarySheet.addRow([]);

    const weekHeaders = Array.from({ length: totalWeeks }, (_, i) => {
      const weekNum = i + 1;
      const weekDates = getWeekDates(semesterStart, semesterEnd, weekNum);
      const breakInfo = breakWeeks[weekNum]
        ? ` BREAK: ${breakWeeks[weekNum]}`
        : "";
      return `Week ${weekNum} (${weekDates.start} To ${weekDates.end})${breakInfo}`;
    });

    const columns = [
      { header: "Subject", key: "subject", width: 20 },
      ...weekHeaders.map((header, i) => ({
        header,
        key: `week${i + 1}`,
        width: 22,
      })),
    ];

    let currentRow = summarySheet.rowCount + 1;
    for (const group of groups) {
      const attendanceRecords: IAttendance[] = await Attendance.find({
        group: group._id,
      })
        .populate({ path: "subject", model: "Subject", select: "name code" })
        .lean();

      const subjectAttendance: Record<string, any> = {};

      attendanceRecords.forEach((record) => {
        const subject = record.subject as ISubject;
        const weekNumber = getWeekNumber(record.date, semesterStart);
        if (weekNumber < 1 || weekNumber > totalWeeks) return;
        if (!subject || !subject._id) return;

        const subjectId = subject._id.toString();
        const subjectCode = subject.code;

        if (!subjectAttendance[subjectId]) {
          subjectAttendance[subjectId] = {
            subjectName: subjectCode,
            weeks: Array(totalWeeks)
              .fill(0)
              .map(() => ({ present: 0, total: 0 })),
          };
        }

        record.records.forEach((entry: any) => {
          subjectAttendance[subjectId].weeks[weekNumber - 1].total++;
          if (entry.status === "present") {
            subjectAttendance[subjectId].weeks[weekNumber - 1].present++;
          }
        });
      });

      // Group Title Row
      const groupTitleRow = summarySheet.getRow(currentRow++);
      groupTitleRow.getCell(1).value = `Group: ${group.name}`;
      groupTitleRow.getCell(1).font = { bold: true };
      groupTitleRow.commit();

      // Add headers including total attendance column
      const headersWithTotal = [
        ...columns,
        { header: "Total Attendance %", key: "total", width: 20 },
      ];
      summarySheet.columns = headersWithTotal;

      const headerRow = summarySheet.getRow(currentRow++);
      headersWithTotal.forEach((col, i) => {
        headerRow.getCell(i + 1).value = col.header;
        headerRow.getCell(i + 1).font = { bold: true };
        headerRow.getCell(i + 1).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFD3D3D3" },
        };
      });
      headerRow.commit();

      // Add each subject’s row with color-coded cells and total attendance
      Object.values(subjectAttendance).forEach((subject: any) => {
        const row = summarySheet.getRow(currentRow++);
        row.getCell(1).value = subject.subjectName;

        let totalPresent = 0;
        let totalSessions = 0;

        subject.weeks.forEach((week: any, index: number) => {
          const cell = row.getCell(index + 2);
          const percentage =
            week.total > 0 ? (week.present / week.total) * 100 : 0;
          totalPresent += week.present;
          totalSessions += week.total;
          cell.value = percentage.toFixed(2);

          // Set color coding
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: {
              argb:
                percentage >= 75
                  ? "FFB6D7A8" // green
                  : percentage >= 50
                    ? "FFFFF2CC" // yellow
                    : "FFF4CCCC", // red
            },
          };
        });

        // Total Attendance Cell
        const totalCell = row.getCell(totalWeeks + 2);
        const overallPercentage =
          totalSessions > 0
            ? ((totalPresent / totalSessions) * 100).toFixed(2)
            : "0.00";
        totalCell.value = overallPercentage;

        totalCell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: {
            argb:
              Number(overallPercentage) >= 75
                ? "FFB6D7A8"
                : Number(overallPercentage) >= 50
                  ? "FFFFF2CC"
                  : "FFF4CCCC",
          },
        };

        row.commit();
      });

      currentRow++;
    }
  }

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );

  res.setHeader(
    "Content-Disposition",
    `attachment; filename=SubjectAttendanceReport_${courseId}.xlsx`
  );

  await workbook.xlsx.write(res);
  res.end();
});

const getCourseWithSubjectReportV2 = asyncHandler(async (req, res, next) => {
  const { courseId } = req.query;

  if (!courseId) {
    res.status(400);
    throw new Error("Course ID is required");
  }

  const courseReport: ICourseReport[] = await Course.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(courseId as string) } },

    {
      $project: {
        courseId: "$_id", // Save the course's _id
        courseName: "$name", // Assuming the course name is in a field called 'name'
        semesters: 1,
        groups: 1, // You might need to adjust this depending on your schema.
      },
    },
    // --- End of New Logic ---

    // Lookup all groups for this course
    {
      $lookup: {
        from: "groups",
        localField: "courseId", // Use the newly projected courseId
        foreignField: "course",
        as: "groupDetails",
      },
    },

    // Unwind groups to process each group separately
    { $unwind: "$groupDetails" },

    // Unwind semesters inside the course
    { $unwind: "$semesters" },

    // Lookup students for each group and compute `isFailed` boolean
    {
      $lookup: {
        from: "students",
        let: { groupId: "$groupDetails._id" },
        pipeline: [
          // Include students who are either in the group (but not currentYear 1)
          // or students who have repeatingSubjects for this group.
          {
            $match: {
              status: "active",
              $expr: {
                $or: [
                  // include students who belong to this group
                  { $eq: ["$group", "$$groupId"] },
                  // include students who are repeating into this group
                  {
                    $gt: [
                      {
                        $size: {
                          $filter: {
                            input: { $ifNull: ["$repeatingSubjects", []] },
                            as: "rs",
                            cond: { $eq: ["$$rs.group", "$$groupId"] },
                          },
                        },
                      },
                      0,
                    ],
                  },
                ],
              },
            },
          },
          {
            $addFields: {
              // repeatingForGroup contains repeatingSubjects entries that belong to this group
              repeatingForGroup: {
                $filter: {
                  input: { $ifNull: ["$repeatingSubjects", []] },
                  as: "rs",
                  cond: { $eq: ["$$rs.group", "$$groupId"] },
                },
              },
              isFailed: {
                $gt: [
                  {
                    $size: {
                      $filter: {
                        input: { $ifNull: ["$repeatingSubjects", []] },
                        as: "rs",
                        cond: { $eq: ["$$rs.hasPassed", false] },
                      },
                    },
                  },
                  0,
                ],
              },
            },
          },
        ],
        as: "studentDetails",
      },
    },
    { $unwind: "$studentDetails" },

    // Lookup attendance per student per semester date range
    {
      $lookup: {
        from: "attendances",
        let: {
          studentId: { $toObjectId: "$studentDetails._id" },
          startDate: "$semesters.startDate",
          endDate: "$semesters.endDate",
          repeatingSubjectIds: {
            $ifNull: [
              {
                $map: {
                  input: { $ifNull: ["$studentDetails.repeatingForGroup", []] },
                  as: "r",
                  in: { $toObjectId: "$$r.subject" },
                },
              },
              [],
            ],
          },
        },
        pipeline: [
          {
            $match: {
              $expr: {
                $in: ["$$studentId", "$records.studentId"],
              },
            },
          },
          // If the student is repeating into this group for specific subjects,
          // restrict attendance docs to those subjects. Otherwise allow all subjects.
          {
            $match: {
              $expr: {
                $or: [
                  { $eq: [{ $size: "$$repeatingSubjectIds" }, 0] },
                  { $in: ["$subject", "$$repeatingSubjectIds"] },
                ],
              },
            },
          },
          { $unwind: "$records" },
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$records.studentId", "$$studentId"] },
                  { $gte: ["$date", "$$startDate"] },
                  { $lte: ["$date", "$$endDate"] },
                ],
              },
            },
          },
          {
            $group: {
              _id: "$subject",
              totalAttendance: { $sum: 1 },
              totalPresent: {
                $sum: {
                  $cond: [{ $eq: ["$records.status", "present"] }, 1, 0],
                },
              },
              statusList: {
                $push: { date: "$date", status: "$records.status" },
              },
            },
          },
          {
            $lookup: {
              from: "subjects",
              localField: "_id",
              foreignField: "_id",
              as: "subject",
            },
          },
          { $unwind: "$subject" },
          {
            $set: {
              statusList: {
                $sortArray: { input: "$statusList", sortBy: { date: 1 } },
              },
            },
          },
          {
            $project: {
              _id: 0,
              subjectName: "$subject.name",
              subjectCode: "$subject.code",
              totalAttendance: 1,
              totalPresent: 1,
              statusList: 1,
            },
          },
        ],
        as: "studentAttendance",
      },
    },

    // Group by semester for each group
    {
      $group: {
        _id: {
          groupId: "$groupDetails._id",
          semester: "$semesters.semester",
          year: "$semesters.year",
          startDate: "$semesters.startDate",
          endDate: "$semesters.endDate",
          breaks: "$semesters.breaks",
        },
        groupName: { $first: "$groupDetails.name" },
        students: {
          $push: {
            studentId: "$studentDetails.studentId",
            firstName: "$studentDetails.firstName",
            lastName: "$studentDetails.lastName",
            dateOfBirth: "$studentDetails.DOB",
            isFailed: "$studentDetails.isFailed",
            attendance: "$studentAttendance",
          },
        },
        // --- Save courseId and courseName to carry them through ---
        courseId: { $first: "$courseId" },
        courseName: { $first: "$courseName" },
      },
    },

    // Format semesterInfo for each group
    {
      $project: {
        _id: 0,
        groupId: "$_id.groupId",
        groupName: 1,
        semester: "$_id.semester",
        year: "$_id.year",
        startDate: "$_id.startDate",
        endDate: "$_id.endDate",
        students: "$students",
        breaks: "$_id.breaks",
        courseId: "$courseId",
        courseName: "$courseName",
      },
    },

    // Group semesters under each group
    {
      $group: {
        _id: "$groupId",
        groupName: { $first: "$groupName" },
        semesterInfo: {
          $push: {
            semester: "$semester",
            year: "$year",
            startDate: "$startDate",
            endDate: "$endDate",
            students: "$students",
            breaks: "$breaks",
          },
        },
        // --- Carry course info through this stage as well ---
        courseId: { $first: "$courseId" },
        courseName: { $first: "$courseName" },
      },
    },

    // Final grouping by course with all groups
    {
      $group: {
        _id: "$courseId", // Now you can use the preserved courseId
        courseName: { $first: "$courseName" }, // And the preserved courseName
        groups: {
          $push: {
            groupId: "$_id",
            groupName: "$groupName",
            semesterInfo: "$semesterInfo",
          },
        },
      },
    },
  ]);

  const workbook = new ExcelJS.Workbook();

  for (const course of courseReport) {
    const { groups, courseName } = course;
    const worksheet = workbook.addWorksheet(courseName);

    const imagePath = path.join(
      __dirname,
      "../../../../public",
      "temp",
      "scl_logo_ai.png"
    );

    let logoId;
    try {
      logoId = workbook.addImage({
        filename: imagePath,
        extension: "png",
      });
      worksheet.addImage(logoId, {
        tl: { col: 0.5, row: 0.5 } as Anchor,
        br: { col: 5.5, row: 3 } as Anchor,
      });
    } catch (error) {
      console.warn(
        "Could not add image, proceeding without it. Error:",
        error.message
      );
    }

    const courseInfoHeaderRow = worksheet.addRow(["Course Information"]);
    courseInfoHeaderRow.eachCell((c) => {
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: reportColors.header },
      };
      c.font = { bold: true, size: 14 };
      c.alignment = { horizontal: "center" };
    });
    worksheet.mergeCells(
      `A${courseInfoHeaderRow.number}:D${courseInfoHeaderRow.number}`
    );

    const courseInfoRows = [["Course Name:", courseName]];

    courseInfoRows.forEach((row) => {
      const worksheetRow = worksheet.addRow(row);
      worksheetRow.eachCell((c, colNumber) => {
        c.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: reportColors.studentInfo },
        };
        if (colNumber === 1) {
          c.font = { bold: true };
        }
        if (colNumber === 2) {
          worksheet.mergeCells(worksheetRow.number, 2, worksheetRow.number, 4);
          c.alignment = { horizontal: "left" };
        }
      });
    });

    worksheet.addRow([]);

    for (const group of groups) {
      const { groupId, groupName, semesterInfo } = group;
      // Group Information Header
      const groupInfoHeaderRow = worksheet.addRow(["Group Information"]);
      groupInfoHeaderRow.eachCell((c) => {
        c.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: reportColors.header },
        };
        c.font = { bold: true, size: 14 };
        c.alignment = { horizontal: "center" };
      });
      worksheet.mergeCells(
        `A${groupInfoHeaderRow.number}:D${groupInfoHeaderRow.number}`
      );

      // Group Details
      const infoRows = [["Group Name:", groupName]];

      infoRows.forEach((row) => {
        const worksheetRow = worksheet.addRow(row);
        worksheetRow.eachCell((c, colNumber) => {
          c.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: reportColors.studentInfo },
          };
          if (colNumber === 1) {
            c.font = { bold: true };
          }
          if (colNumber === 2) {
            worksheet.mergeCells(
              worksheetRow.number,
              2,
              worksheetRow.number,
              3
            );
            c.alignment = { horizontal: "left" };
          }
        });
      });

      worksheet.addRow([]); // Empty row for spacing

      // Attendance Information Header
      const attendanceInfoHeaderRow = worksheet.addRow([
        "Attendance Information",
      ]);

      attendanceInfoHeaderRow.eachCell((c) => {
        c.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: reportColors.header },
        };
        c.font = { bold: true, size: 14 };
        c.alignment = { horizontal: "center" };
      });

      worksheet.mergeCells(
        `A${attendanceInfoHeaderRow.number}:D${attendanceInfoHeaderRow.number}`
      );

      if (semesterInfo && semesterInfo.length > 0) {
        for (const semester of semesterInfo) {
          const {
            breaks,
            endDate,
            year,
            students,
            startDate,
            semester: semesterDetail,
          } = semester;

          // Semester Information Header
          const semesterHeaderRow = worksheet.addRow([
            `Semester ${semesterDetail}, Year ${year}`,
          ]);
          semesterHeaderRow.eachCell((c) => {
            c.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: reportColors.semesterHeader },
            };
            c.font = { bold: true };
            c.alignment = { horizontal: "center" };
          });
          worksheet.mergeCells(
            `A${semesterHeaderRow.number}:D${semesterHeaderRow.number}`
          );

          const semesterDatesRow = worksheet.addRow([
            `From: ${new Date(startDate).toLocaleDateString()}`,
            `To: ${new Date(endDate).toLocaleDateString()}`,
          ]);
          semesterDatesRow.eachCell((c, colNumber) => {
            c.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: reportColors.semesterHeader },
            };
            c.font = { bold: true };
            if (colNumber === 2) {
              worksheet.mergeCells(
                `B${semesterDatesRow.number}:D${semesterDatesRow.number}`
              );
              c.alignment = { horizontal: "left" };
            }
          });

          const uniqueDateSubjectPairs = new Map();
          students?.forEach((student) => {
            student.attendance?.forEach((att) => {
              att.statusList?.forEach((status) => {
                const dateKey = dayjs(status.date).format("YYYY-MM-DD");
                const pairKey = `${dateKey}_${att.subjectCode}`;
                if (!uniqueDateSubjectPairs.has(pairKey)) {
                  uniqueDateSubjectPairs.set(pairKey, {
                    date: dateKey,
                    subjectCode: att.subjectCode,
                    isBreak: false,
                  });
                }
              });
            });
          });

          const sortedDateSubjectColumns = Array.from(
            uniqueDateSubjectPairs.values()
          ).sort((a, b) => {
            const dateComparison = dayjs(a.date).diff(dayjs(b.date));
            if (dateComparison !== 0) {
              return dateComparison;
            }
            return a.subjectCode.localeCompare(b.subjectCode);
          });

          sortedDateSubjectColumns.forEach((pair) => {
            pair.isBreak = false;
            pair.breakName = null;
            if (breaks && breaks.length > 0) {
              breaks.forEach((br) => {
                if (!br.startDate || !br.endDate) return;
                const classDate = startOfDay(new Date(pair.date));
                const breakStart = startOfDay(new Date(br.startDate));
                const breakEnd = endOfDay(new Date(br.endDate));

                if (
                  classDate.getTime() <= breakEnd.getTime() &&
                  classDate.getTime() >= breakStart.getTime()
                ) {
                  pair.isBreak = true;
                  pair.breakName = br.reason;
                }
              });
            }
          });

          const headerRow1Data = [
            "Student ID",
            "First Name",
            "Last Name",
            "DOB",
          ];
          const headerRow2Data = ["", "", "", ""];

          sortedDateSubjectColumns.forEach((pair) => {
            if (pair.isBreak) {
              headerRow1Data.push(`BREAK: ${pair.breakName}`);
              headerRow2Data.push(dayjs(pair.date).format("YYYY-MM-DD"));
            } else {
              headerRow1Data.push(pair.subjectCode);
              headerRow2Data.push(dayjs(pair.date).format("YYYY-MM-DD"));
            }
          });

          headerRow1Data.push("Total Classes", "Present", "Percentage");
          headerRow2Data.push("", "", "");

          // --- UPDATED FREEZE PANE LOGIC ---
          // Get the row number BEFORE adding the main data headers
          const startOfDataTableY = (worksheet.lastRow?.number || 0) + 1;

          // Add header rows
          const headerRow1 = worksheet.addRow(headerRow1Data);
          const headerRow2 = worksheet.addRow(headerRow2Data);

          // Define the freeze pane after the headers have been added
          const freezeYPosition = headerRow2.number;
          worksheet.views = [
            { state: "frozen", xSplit: 4, ySplit: freezeYPosition },
          ];
          // --- END OF UPDATED FREEZE PANE LOGIC ---

          [headerRow1, headerRow2].forEach((row) => {
            row.eachCell((cell) => {
              cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: reportColors.subjectHeader },
              };
              cell.font = { bold: true };
              cell.border = {
                top: { style: "thin" },
                left: { style: "thin" },
                bottom: { style: "thin" },
                right: { style: "thin" },
              };
            });
          });

          let colIndexOffset = 4;
          sortedDateSubjectColumns.forEach((pair) => {
            if (pair.isBreak) {
              worksheet.getCell(headerRow1.number, colIndexOffset + 1).fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: reportColors.dayHeader },
              };
              worksheet.getCell(headerRow2.number, colIndexOffset + 1).fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: reportColors.dayHeader },
              };
            }
            colIndexOffset++;
          });

          students?.forEach((student) => {
            let totalClasses = 0;
            let presentClasses = 0;
            const rowData = [
              student.studentId,
              student.firstName,
              student.lastName,
              dayjs(student.dateOfBirth).format("YYYY-MM-DD"),
            ];

            const studentAttendanceMap = new Map();
            student.attendance?.forEach((att) => {
              att.statusList?.forEach((status) => {
                const pairKey = `${dayjs(status.date).format(
                  "YYYY-MM-DD"
                )}_${att.subjectCode}`;
                studentAttendanceMap.set(
                  pairKey,
                  status.status?.[0]?.toUpperCase() || ""
                );
              });
            });

            sortedDateSubjectColumns.forEach((pair) => {
              const attendanceDate = dayjs(pair.date).startOf("day");
              const matchedBreak = breaks?.find((br) => {
                const breakStart = dayjs(br.startDate).startOf("day");
                const breakEnd = dayjs(br.endDate).endOf("day");
                return (
                  attendanceDate.isSameOrAfter(breakStart) &&
                  attendanceDate.isSameOrBefore(breakEnd)
                );
              });

              if (matchedBreak) {
                rowData.push(matchedBreak.reason || "Break");
              } else {
                const pairKey = `${pair.date}_${pair.subjectCode}`;
                const status = studentAttendanceMap.get(pairKey) || "";
                rowData.push(status);

                if (status === "P" || status === "A" || status === "L") {
                  totalClasses++;
                  if (status === "P") {
                    presentClasses++;
                  }
                }
              }
            });

            rowData.push(totalClasses.toString());
            rowData.push(presentClasses.toString());
            rowData.push(
              totalClasses > 0
                ? ((presentClasses / totalClasses) * 100).toFixed(2) + "%"
                : "N/A"
            );

            const studentRow = worksheet.addRow(rowData);

            studentRow.eachCell((cell, colNumber) => {
              cell.border = {
                top: { style: "thin" },
                left: { style: "thin" },
                bottom: { style: "thin" },
                right: { style: "thin" },
              };

              const attendanceColIndex = colNumber - 1 - 4;

              if (
                attendanceColIndex >= 0 &&
                attendanceColIndex < sortedDateSubjectColumns.length
              ) {
                const currentPair =
                  sortedDateSubjectColumns[attendanceColIndex];

                if (currentPair.isBreak) {
                  cell.fill = {
                    type: "pattern",
                    pattern: "solid",
                    fgColor: { argb: reportColors.noDataCell },
                  };
                } else {
                  const cellValue = cell.value;
                  if (cellValue === "P") {
                    cell.fill = {
                      type: "pattern",
                      pattern: "solid",
                      fgColor: { argb: reportColors.presentCell },
                    };
                  } else if (cellValue === "A") {
                    cell.fill = {
                      type: "pattern",
                      pattern: "solid",
                      fgColor: { argb: reportColors.absentCell },
                    };
                  } else if (cellValue === "-") {
                    cell.fill = {
                      type: "pattern",
                      pattern: "solid",
                      fgColor: { argb: reportColors.noDataCell },
                    };
                  } else if (cellValue === "") {
                    cell.fill = {
                      type: "pattern",
                      pattern: "solid",
                      fgColor: { argb: reportColors.noDataCell },
                    };
                  }
                }
              }
            });

            const summaryStartCol = rowData.length - 2;
            studentRow.getCell(summaryStartCol).fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: reportColors.totalsRow },
            };
            studentRow.getCell(summaryStartCol + 1).fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: reportColors.totalsRow },
            };
            studentRow.getCell(summaryStartCol + 2).fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: reportColors.totalsRow },
            };

            // If student is marked as failed, highlight their identifying columns and summaries
            if (student.isFailed) {
              for (let ci = 1; ci <= 4; ci++) {
                const cell = studentRow.getCell(ci);
                cell.fill = {
                  type: "pattern",
                  pattern: "solid",
                  fgColor: { argb: reportColors.failedStudentRow },
                };
              }

              for (let ci = summaryStartCol; ci <= summaryStartCol + 2; ci++) {
                const cell = studentRow.getCell(ci);
                cell.fill = {
                  type: "pattern",
                  pattern: "solid",
                  fgColor: { argb: reportColors.failedStudentRow },
                };
              }
            }
          });

          const defaultAttendanceColumnWidth = 10;
          worksheet.columns = [
            { width: 12 },
            { width: 15 },
            { width: 15 },
            { width: 12 },
            ...Array(sortedDateSubjectColumns.length).fill({
              width: defaultAttendanceColumnWidth,
            }),
            { width: 12 },
            { width: 12 },
            { width: 12 },
          ];

          const lastRow = worksheet.lastRow?.number || 0;
          if (lastRow > 0) {
            for (let r = startOfDataTableY; r <= lastRow; r++) {
              for (let c = 1; c <= headerRow1Data.length; c++) {
                const cell = worksheet.getCell(r, c);
                if (!cell.border) {
                  cell.border = {
                    top: { style: "thin" },
                    left: { style: "thin" },
                    bottom: { style: "thin" },
                    right: { style: "thin" },
                  };
                }
              }
            }
          }

          worksheet.addRow([]);
        }
      }
    }
  }

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename=${courseReport[0]?.courseName}.xlsx`
  );

  await workbook.xlsx.write(res);
  res.end();
});

// const getCourseWithFailedStudentsReport = asyncHandler(
//   async (req, res, next) => {
//     const { courseId } = req.query;
//     if (!courseId) {
//       res.status(400);
//       throw new Error("Course Id is required");
//     }

//     const failedStudentsReport: FailedStudents[] = await Course.aggregate([
//       // 1) Pick the course
//       { $match: { _id: new mongoose.Types.ObjectId(courseId as string) } },

//       // 2) Bring in students of this course (pipeline-style lookup because of dotted field)
//       {
//         $lookup: {
//           from: "students",
//           let: { courseId: "$_id" },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $and: [
//                     { $eq: ["$courseName", "$$courseId"] },
//                     {
//                       $gt: [
//                         { $size: { $ifNull: ["$repeatingSubjects", []] } },
//                         1,
//                       ],
//                     },
//                   ],
//                 },
//               },
//             },
//           ],
//           as: "students",
//         },
//       },

//       // 3) Unwind students and their repeating subjects
//       { $unwind: "$students" },
//       { $unwind: "$students.repeatingSubjects" },

//       // (optional) only current repeats (failed)
//       // { $match: { "students.repeatingSubjects.hasPassed": false } },

//       // 4) Prepare join keys and carry human-readable names
//       {
//         $set: {
//           studentId: "$students._id",
//           courseStudentId: "$students.studentId",
//           studentFirstName: "$students.firstName",
//           studentLastName: "$students.lastName",
//           // choose what you want for repeatingCohort; here I use student's inActiveSince as you showed
//           // repeatingCohort: "$students.inActiveSince",

//           subjId: { $toObjectId: "$students.repeatingSubjects.subject" },
//           grpId: { $toObjectId: "$students.repeatingSubjects.group" },
//         },
//       },

//       {
//         $lookup: {
//           from: "subjects",
//           localField: "subjId",
//           foreignField: "_id",
//           as: "subjectInfo",
//         },
//       },
//       { $unwind: "$subjectInfo" },

//       {
//         $lookup: {
//           from: "groups",
//           localField: "grpId",
//           foreignField: "_id",
//           as: "groupInfo",
//         },
//       },
//       { $unwind: "$groupInfo" },

//       // 5) Lookup attendance for each subject+group
//       {
//         $lookup: {
//           from: "attendances",
//           let: { subjId: "$subjId", grpId: "$grpId", studentId: "$studentId" },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $and: [
//                     { $eq: ["$subject", "$$subjId"] },
//                     { $eq: ["$group", "$$grpId"] },
//                   ],
//                 },
//               },
//             },
//             {
//               $project: {
//                 _id: 1,
//                 date: 1,
//                 studentRecord: {
//                   $filter: {
//                     input: "$records",
//                     as: "record",
//                     cond: { $eq: ["$$record.studentId", "$$studentId"] },
//                   },
//                 },
//               },
//             },
//             {
//               $addFields: {
//                 status: {
//                   $cond: [
//                     { $gt: [{ $size: "$studentRecord" }, 0] },
//                     { $arrayElemAt: ["$studentRecord.status", 0] },
//                     "N/A",
//                   ],
//                 },
//               },
//             },
//             {
//               $project: { _id: 1, date: 1, status: 1 },
//             },
//           ],
//           as: "attendance",
//         },
//       },

//       // 6) Compute totals
//       {
//         $addFields: {
//           totalClasses: { $size: "$attendance" },
//           totalPresent: {
//             $size: {
//               $filter: {
//                 input: "$attendance",
//                 as: "att",
//                 cond: { $eq: ["$$att.status", "present"] },
//               },
//             },
//           },
//         },
//       },

//       // 7) Reshape per repeating subject
//       {
//         $group: {
//           _id: {
//             courseId: "$_id",
//             courseName: "$name", // carry original course name
//             studentId: "$courseStudentId",
//             firstName: "$studentFirstName",
//             lastName: "$studentLastName",
//           },
//           repeatingSubjects: {
//             $push: {
//               subjectName: "$subjectInfo.name",
//               groupName: "$groupInfo.name",
//               hasPassed: "$students.repeatingSubjects.hasPassed",
//               attendance: "$attendance",
//               totalClasses: "$totalClasses",
//               totalPresent: "$totalPresent",
//             },
//           },
//         },
//       },

//       // 8) Group again to get course at header
//       {
//         $group: {
//           _id: { courseId: "$_id.courseId", courseName: "$_id.courseName" },
//           students: {
//             $push: {
//               studentId: "$_id.studentId",
//               firstName: "$_id.firstName",
//               lastName: "$_id.lastName",
//               repeatingSubjects: "$repeatingSubjects",
//             },
//           },
//         },
//       },

//       // 9) Final reshape
//       {
//         $project: {
//           _id: 0,
//           courseId: "$_id.courseId",
//           courseName: "$_id.courseName",
//           students: 1,
//         },
//       },
//     ]);

//     const workbook = new ExcelJS.Workbook();
//     if (failedStudentsReport.length > 0) {
//       for (const report of failedStudentsReport) {
//         const { courseName, students } = report;
//         const worksheet = workbook.addWorksheet("Repeating Students");

//         const sortedDates = Array.from(
//           new Set(
//             students.flatMap((s) =>
//               s.repeatingSubjects.flatMap(
//                 (rs) => rs.attendance.map((a) => a.date) // use only YYYY-MM-DD
//               )
//             )
//           )
//         ).sort();

//         // Add course name as header row (merged)
//         worksheet.mergeCells("A1", "H1");
//         worksheet.getCell("A1").value = `Course Name: ${courseName}`;
//         worksheet.getCell("A1").font = { bold: true, size: 14 };

//         // Prepare table header
//         const headerRow = [
//           "Student ID",
//           "Student Name",
//           "Subject",
//           "Group",
//           "Total Classes",
//           "Total Present",
//           "Percentage %",
//           "Has Passed",
//           ...sortedDates,
//         ];
//         worksheet.addRow(headerRow);

//         let startRow = 3;

//         // 3. Populate data
//         students.forEach((student) => {
//           const studentName = `${student.firstName} ${student.lastName}`;

//           student.repeatingSubjects.forEach((subject) => {
//             const percentage =
//               subject.totalClasses > 0
//                 ? Math.round(
//                     (subject.totalPresent / subject.totalClasses) * 100
//                   )
//                 : 0;

//             const row = worksheet.addRow([
//               student.studentId,
//               studentName,
//               subject.subjectName,
//               subject.groupName,
//               subject.totalClasses,
//               subject.totalPresent,
//               `${percentage}%`,
//               subject.hasPassed ? "✅" : "❌",
//               ...sortedDates.map((date) => {
//                 const entry = subject.attendance.find((a) => a.date === date);
//                 if (!entry) return "N/A";
//                 if (entry.status.toLowerCase() === "present") return "P";
//                 if (entry.status.toLowerCase() === "absent") return "A";
//                 return "N/A";
//               }),
//             ]);

//             // ✅ Color formatting for attendance
//             sortedDates.forEach((date, idx) => {
//               const cell = row.getCell(9 + idx); // attendance starts at col I (9)
//               if (cell.value === "P")
//                 cell.fill = {
//                   type: "pattern",
//                   pattern: "solid",
//                   fgColor: { argb: "C6EFCE" },
//                 }; // green
//               if (cell.value === "A")
//                 cell.fill = {
//                   type: "pattern",
//                   pattern: "solid",
//                   fgColor: { argb: "FFC7CE" },
//                 }; // red
//               if (cell.value === "N/A")
//                 cell.fill = {
//                   type: "pattern",
//                   pattern: "solid",
//                   fgColor: { argb: "E7E6E6" },
//                 }; // gray
//             });
//           });

//           // Merge StudentId + Name cells vertically if >1 subject
//           const subjectsCount = student.repeatingSubjects.length;
//           if (subjectsCount > 1) {
//             worksheet.mergeCells(
//               `A${startRow}:A${startRow + subjectsCount - 1}`
//             );
//             worksheet.mergeCells(
//               `B${startRow}:B${startRow + subjectsCount - 1}`
//             );
//           }
//           startRow += subjectsCount;
//         });
//       }
//     }

//     res.setHeader(
//       "Content-Type",
//       "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
//     );
//     res.setHeader(
//       "Content-Disposition",
//       `attachment; filename=${failedStudentsReport[0]?.courseName}.xlsx`
//     );

//     await workbook.xlsx.write(res);
//     res.end();
//   }
// );

const getCourseWithFailedStudentsReport = asyncHandler(
  async (req, res, next) => {
    const { courseId } = req.query;

    if (!courseId) {
      res.status(400);
      throw new Error("Course ID is required");
    }

    // Your aggregation pipeline that returns data in the format you provided
    const failedStudentsReport: FailedStudents[] = await Course.aggregate([
      // 1) Pick the course
      { $match: { _id: new mongoose.Types.ObjectId(courseId as string) } },

      // 2) Bring in students of this course (pipeline-style lookup because of dotted field)
      {
        $lookup: {
          from: "students",
          let: { courseId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$courseName", "$$courseId"] },
                    {
                      $gt: [
                        { $size: { $ifNull: ["$repeatingSubjects", []] } },
                        1,
                      ],
                    },
                  ],
                },
              },
            },
          ],
          as: "students",
        },
      },

      // 3) Unwind students and their repeating subjects
      { $unwind: "$students" },
      { $unwind: "$students.repeatingSubjects" },

      // (optional) only current repeats (failed)
      // { $match: { "students.repeatingSubjects.hasPassed": false } },

      // 4) Prepare join keys and carry human-readable names
      {
        $set: {
          studentId: "$students._id",
          courseStudentId: "$students.studentId",
          studentFirstName: "$students.firstName",
          studentLastName: "$students.lastName",
          // choose what you want for repeatingCohort; here I use student's inActiveSince as you showed
          // repeatingCohort: "$students.inActiveSince",

          subjId: { $toObjectId: "$students.repeatingSubjects.subject" },
          grpId: { $toObjectId: "$students.repeatingSubjects.group" },
        },
      },

      {
        $lookup: {
          from: "subjects",
          localField: "subjId",
          foreignField: "_id",
          as: "subjectInfo",
        },
      },
      { $unwind: "$subjectInfo" },

      {
        $lookup: {
          from: "groups",
          localField: "grpId",
          foreignField: "_id",
          as: "groupInfo",
        },
      },
      { $unwind: "$groupInfo" },

      // 5) Lookup attendance for each subject+group
      {
        $lookup: {
          from: "attendances",
          let: { subjId: "$subjId", grpId: "$grpId", studentId: "$studentId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$subject", "$$subjId"] },
                    { $eq: ["$group", "$$grpId"] },
                  ],
                },
              },
            },
            {
              $project: {
                _id: 1,
                date: 1,
                studentRecord: {
                  $filter: {
                    input: "$records",
                    as: "record",
                    cond: { $eq: ["$$record.studentId", "$$studentId"] },
                  },
                },
              },
            },
            {
              $addFields: {
                status: {
                  $cond: [
                    { $gt: [{ $size: "$studentRecord" }, 0] },
                    { $arrayElemAt: ["$studentRecord.status", 0] },
                    "N/A",
                  ],
                },
              },
            },
            {
              $project: { _id: 1, date: 1, status: 1 },
            },
          ],
          as: "attendance",
        },
      },

      // 6) Compute totals
      {
        $addFields: {
          totalClasses: { $size: "$attendance" },
          totalPresent: {
            $size: {
              $filter: {
                input: "$attendance",
                as: "att",
                cond: { $eq: ["$$att.status", "present"] },
              },
            },
          },
        },
      },

      // 7) Reshape per repeating subject
      {
        $group: {
          _id: {
            courseId: "$_id",
            courseName: "$name", // carry original course name
            studentId: "$courseStudentId",
            firstName: "$studentFirstName",
            lastName: "$studentLastName",
          },
          repeatingSubjects: {
            $push: {
              subjectName: "$subjectInfo.name",
              groupName: "$groupInfo.name",
              hasPassed: "$students.repeatingSubjects.hasPassed",
              attendance: "$attendance",
              totalClasses: "$totalClasses",
              totalPresent: "$totalPresent",
            },
          },
        },
      },

      // 8) Group again to get course at header
      {
        $group: {
          _id: { courseId: "$_id.courseId", courseName: "$_id.courseName" },
          students: {
            $push: {
              studentId: "$_id.studentId",
              firstName: "$_id.firstName",
              lastName: "$_id.lastName",
              repeatingSubjects: "$repeatingSubjects",
            },
          },
        },
      },

      // 9) Final reshape
      {
        $project: {
          _id: 0,
          courseId: "$_id.courseId",
          courseName: "$_id.courseName",
          students: 1,
        },
      },
    ]);
    const workbook = new ExcelJS.Workbook();

    for (const course of failedStudentsReport) {
      const { students, courseName } = course;
      const worksheet = workbook.addWorksheet(courseName);

      // Add logo (if available) - same as before
      try {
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
      } catch (error) {
        console.warn(
          "Could not add image, proceeding without it. Error:",
          error.message
        );
      }

      // Course Information Header - same as before
      const courseInfoHeaderRow = worksheet.addRow(["Course Information"]);
      courseInfoHeaderRow.eachCell((c) => {
        c.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: reportColors.header },
        };
        c.font = { bold: true, size: 14 };
        c.alignment = { horizontal: "center" };
      });
      worksheet.mergeCells(
        `A${courseInfoHeaderRow.number}:D${courseInfoHeaderRow.number}`
      );

      const courseInfoRows = [["Course Name:", courseName]];
      courseInfoRows.forEach((row) => {
        const worksheetRow = worksheet.addRow(row);
        worksheetRow.eachCell((c, colNumber) => {
          c.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: reportColors.studentInfo },
          };
          if (colNumber === 1) c.font = { bold: true };
          if (colNumber === 2) {
            worksheet.mergeCells(
              worksheetRow.number,
              2,
              worksheetRow.number,
              4
            );
            c.alignment = { horizontal: "left" };
          }
        });
      });

      worksheet.addRow([]);

      // Attendance Information Header
      const attendanceInfoHeaderRow = worksheet.addRow([
        "Attendance Information",
      ]);
      attendanceInfoHeaderRow.eachCell((c) => {
        c.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: reportColors.header },
        };
        c.font = { bold: true, size: 14 };
        c.alignment = { horizontal: "center" };
      });
      worksheet.mergeCells(
        `A${attendanceInfoHeaderRow.number}:D${attendanceInfoHeaderRow.number}`
      );
      worksheet.addRow([]);

      // Use the first student's first subject to get the date structure
      const sampleSubject = students[0]?.repeatingSubjects[0];
      const dateColumns = sampleSubject?.attendance || [];

      // Create header rows
      const headerRow1Data = [
        "Student ID",
        "First Name",
        "Last Name",
        "Subject",
        "Group",
        "Passed?",
      ];

      // Add date columns from the attendance array directly
      dateColumns.forEach((attendanceEntry) => {
        const date = new Date(attendanceEntry.date);
        headerRow1Data.push(dayjs(date).format("DD-MM-YYYY"));
      });

      // Add summary columns
      headerRow1Data.push("Total Classes", "Present", "Percentage");

      // Add header rows to worksheet
      const headerRow1 = worksheet.addRow(headerRow1Data);

      // Style header rows
      [headerRow1].forEach((row) => {
        row.eachCell((cell, colNumber) => {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: reportColors.subjectHeader },
          };
          cell.font = { bold: true };
          cell.border = {
            top: { style: "thin" },
            left: { style: "thin" },
            bottom: { style: "thin" },
            right: { style: "thin" },
          };
          cell.alignment = { horizontal: "center", vertical: "justify" };
        });
      });

      // Freeze panes (first 6 columns and first 2 rows)
      worksheet.views = [{ state: "frozen", xSplit: 6, ySplit: 2 }];

      // Track current row for merging
      let currentStudentStartRow = 0;

      // Add student data
      students.forEach((student, studentIndex) => {
        currentStudentStartRow = worksheet.rowCount + 1;
        let studentSubjectCount = 0;

        student.repeatingSubjects.forEach((subject, subjectIndex) => {
          const rowData = [
            subjectIndex === 0 ? student.studentId : "", // Only show student ID for first subject
            subjectIndex === 0 ? student.firstName : "", // Only show first name for first subject
            subjectIndex === 0 ? student.lastName : "", // Only show last name for first subject
            subject.subjectName,
            subject.groupName,
            subject.hasPassed ? "YES" : "NO",
          ];

          // Map over the attendance array directly to maintain the original order
          subject.attendance.forEach((attendanceEntry) => {
            const status = attendanceEntry.status;
            let statusCode = "";
            if (status === "present") statusCode = "P";
            else if (status === "absent") statusCode = "A";
            else if (status === "N/A") statusCode = "-";
            else statusCode = status[0]?.toUpperCase() || "-";

            rowData.push(statusCode);
          });

          // Add summary data
          rowData.push(subject.totalClasses.toString());
          rowData.push(subject.totalPresent.toString());

          const attendancePercent =
            subject.totalClasses > 0
              ? ((subject.totalPresent / subject.totalClasses) * 100).toFixed(
                  2
                ) + "%"
              : "0%";
          rowData.push(attendancePercent);

          // Add the row to worksheet
          const studentRow = worksheet.addRow(rowData);
          studentSubjectCount++;

          // Apply styling
          studentRow.eachCell((cell, colNumber) => {
            cell.border = {
              top: { style: "thin" },
              left: { style: "thin" },
              bottom: { style: "thin" },
              right: { style: "thin" },
            };

            // Style attendance cells based on status
            if (colNumber > 6 && colNumber <= 6 + dateColumns.length) {
              const cellValue = cell.value;
              if (cellValue === "P") {
                cell.fill = {
                  type: "pattern",
                  pattern: "solid",
                  fgColor: { argb: reportColors.presentCell },
                };
              } else if (cellValue === "A") {
                cell.fill = {
                  type: "pattern",
                  pattern: "solid",
                  fgColor: { argb: reportColors.absentCell },
                };
              } else if (cellValue === "-") {
                cell.fill = {
                  type: "pattern",
                  pattern: "solid",
                  fgColor: { argb: reportColors.noDataCell },
                };
              }
            }

            // Style summary cells
            if (colNumber > 6 + dateColumns.length) {
              cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: reportColors.totalsRow },
              };
              cell.font = { bold: true };
            }
          });
        });

        // Merge student info cells vertically
        if (studentSubjectCount > 1) {
          worksheet.mergeCells(
            `A${currentStudentStartRow}:A${currentStudentStartRow + studentSubjectCount - 1}`
          );
          worksheet.mergeCells(
            `B${currentStudentStartRow}:B${currentStudentStartRow + studentSubjectCount - 1}`
          );
          worksheet.mergeCells(
            `C${currentStudentStartRow}:C${currentStudentStartRow + studentSubjectCount - 1}`
          );
        }

        // Center align the merged student info cells
        if (studentSubjectCount > 0) {
          for (let col = 1; col <= 3; col++) {
            const cell = worksheet.getCell(currentStudentStartRow, col);
            cell.alignment = { vertical: "middle", horizontal: "center" };
          }
        }

        // Add empty row between students
        worksheet.addRow([]);
      });

      // Set column widths
      worksheet.columns = [
        { width: 15 }, // Student ID
        { width: 15 }, // First Name
        { width: 15 }, // Last Name
        { width: 35 }, // Subject
        { width: 10 }, // Group
        { width: 8 }, // Passed?
        ...Array(dateColumns.length).fill({ width: 8 }), // Date columns
        { width: 12 }, // Total Classes
        { width: 12 }, // Present
        { width: 12 }, // Percentage
      ];

      // Auto-filter on headers
      worksheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 2, column: 6 + dateColumns.length + 3 },
      };
    }

    // Set response headers and send file
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=${failedStudentsReport[0]?.courseName}_Attendance_Report.xlsx`
    );

    await workbook.xlsx.write(res);
    res.end();
  }
);

export {
  getCourseReport,
  getCourseWithFailedStudentsReport,
  getCourseWithGroupsReport,
  getCourseWithSubjectReport,
  getCourseWithSubjectReportV2,
};
