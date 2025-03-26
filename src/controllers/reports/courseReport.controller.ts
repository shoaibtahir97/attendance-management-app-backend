// import { format } from "date-fns";
// import dayjs from "dayjs";
// import ExcelJS, { Anchor } from "exceljs";
// import path from "path";
// import { Attendance, IAttendance } from "../../models/attendance.model";
// import { Course } from "../../models/course.model";
// import { Group } from "../../models/group.model";
// import { IStudent, Student } from "../../models/student.model";
import { asyncHandler } from "../../utils/asyncHandler";
// import { getWeekNumber } from "../../utils/formatDateTime";

// interface AttendanceAccumulator {
//   [key: `week${number}`]: number;
// }

const getCourseReport = asyncHandler(async (req, res, next) => {
  //   const { group: groupId } = req.query;
  //   if (!groupId) {
  //     res.status(400);
  //     throw new Error("Group is required");
  //   }
  //   const students: IStudent[] = await Student.find({ group: groupId })
  //     .populate({
  //       path: "notes",
  //       model: "Note",
  //       select: "note",
  //     })
  //     .lean();
  //   const group = await Group.findById(groupId).lean();
  //   const course = await Course.findById(group?.course);
  //   const attendanceRecords: IAttendance[] = await Attendance.find({
  //     group: groupId,
  //   }).lean();
  //   const studentAttendance = students.map((student: IStudent) => {
  //     return {
  //       student_id: student._id,
  //       studentId: student.studentId,
  //       studentFirstName: student.firstName,
  //       studentLastName: student.lastName,
  //       weeklyAttendance: Array(12)
  //         .fill(0)
  //         .map(() => ({ present: 0, total: 0 })),
  //       overallAttendance: { present: 0, total: 0 },
  //       comments:
  //         student.notes && student.notes.length > 0
  //           ? student.notes.reduce((acc, note) => {
  //               return acc + `${note.note}, `;
  //             }, "")
  //           : "",
  //     };
  //   });
  //   const cohortStartDate = new Date(course?.cohortStartDate!);
  //   attendanceRecords.forEach((record) => {
  //     const weekNumber = getWeekNumber(record.date, cohortStartDate);
  //     if (weekNumber < 1 || weekNumber > 12) return; // Ignore records outside the 12-week period
  //     record.records.forEach((attendance) => {
  //       const student: any = studentAttendance.find(
  //         (s) => s.student_id.toString() === attendance.studentId.toString()
  //       );
  //       if (student) {
  //         student.weeklyAttendance[weekNumber - 1].total++;
  //         student.overallAttendance.total++;
  //         if (attendance.status === "present") {
  //           student.weeklyAttendance[weekNumber - 1].present++;
  //           student.overallAttendance.present++;
  //         }
  //       }
  //     });
  //   });
  //   const reportData = studentAttendance.map((student) => ({
  //     studentId: student.studentId,
  //     studentFirstName: student.studentFirstName,
  //     studentLastName: student.studentLastName,
  //     weeklyAttendance: student.weeklyAttendance.map((week) => ({
  //       percentage:
  //         week.total > 0
  //           ? ((week.present / week.total) * 100).toFixed(2)
  //           : "0.00",
  //     })),
  //     overallAttendance: (
  //       (student.overallAttendance.present / student.overallAttendance.total) *
  //       100
  //     ).toFixed(2),
  //     comments: student.comments,
  //   }));
  //   // Generate Excel file
  //   const workbook = new ExcelJS.Workbook();
  //   const worksheet = workbook.addWorksheet("Attendance Report");
  //   // Add headers
  //   worksheet.columns = [
  //     { header: "Student ID", key: "studentId", width: 10 },
  //     { header: "Student Name", key: "studentName", width: 20 },
  //     ...Array.from({ length: 12 }, (_, i) => ({
  //       header: `Week ${i + 1} (%)`,
  //       key: `week${i + 1}`,
  //       width: 15,
  //     })),
  //     { header: "Overall Attendance (%)", key: "overallAttendance", width: 20 },
  //     { header: "Comments", key: "comments" },
  //   ];
  //   // Add rows
  //   reportData.forEach((data) => {
  //     worksheet.addRow({
  //       studentId: data.studentId,
  //       studentName: `${data.studentFirstName} ${data.studentLastName}`,
  //       ...data.weeklyAttendance.reduce<AttendanceAccumulator>(
  //         (acc, week, index) => {
  //           acc[`week${index + 1}`] = Number(week.percentage);
  //           return acc;
  //         },
  //         {}
  //       ),
  //       overallAttendance: data.overallAttendance,
  //       comments: data.comments,
  //     });
  //   });
  //   // Add a chart
  //   //   const chart = worksheet.addChart({
  //   //     type: "bar",
  //   //     title: "Overall Attendance",
  //   //     data: {
  //   //       labels: reportData.map(
  //   //         (data) => `${data.studentFirstName} ${data.studentLastName}`
  //   //       ),
  //   //       datasets: [
  //   //         {
  //   //           values: reportData.map((data) => parseFloat(data.overallAttendance)),
  //   //         },
  //   //       ],
  //   //     },
  //   //   });
  //   //   worksheet.addChart(chart);
  //   // Save the file
  //   res.setHeader(
  //     "Content-Type",
  //     "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  //   );
  //   res.setHeader(
  //     "Content-Disposition",
  //     `attachment; filename=AttendanceReport_${groupId}.xlsx`
  //   );
  //   // Stream the workbook to the client
  //   await workbook.xlsx.write(res);
  //   res.end();
});

const getCourseWithGroupsReport = asyncHandler(async (req, res, next) => {
  //   const { courseId } = req.query;
  //   if (!courseId) {
  //     res.status(400);
  //     throw new Error("Course ID is required");
  //   }
  //   const course = await Course.findById(courseId).lean();
  //   if (!course) {
  //     res.status(404);
  //     throw new Error("Course not found");
  //   }
  //   const groups = await Group.find({ course: courseId }).lean();
  //   const workbook = new ExcelJS.Workbook();
  //   const worksheet = workbook.addWorksheet(`${course.name}`);
  //   const imagePath = path.join(
  //     __dirname,
  //     "../../../../public",
  //     "temp",
  //     "scl_logo_ai.png"
  //   );
  //   const logoId = workbook.addImage({
  //     filename: imagePath,
  //     extension: "png",
  //   });
  //   // Insert the image spanning up to column 5
  //   worksheet.addImage(logoId, {
  //     tl: { col: 0.5, row: 0.5 } as Anchor,
  //     br: { col: 5.5, row: 3 } as Anchor,
  //   });
  //   // Add course information
  //   worksheet.addRow([`Course: ${course.name}`]).eachCell((cell) => {
  //     cell.font = { bold: true };
  //   });
  //   worksheet
  //     .addRow([`Generated At: ${format(new Date(), "d MMMM yyyy, HH:mm")}`])
  //     .eachCell((cell) => {
  //       cell.font = { bold: true };
  //     });
  //   worksheet.addRow([]);
  //   worksheet.addRow([`Foundation Year: First Semester`]).eachCell((cell) => {
  //     cell.font = { bold: true };
  //   });
  //   worksheet.addRow([]);
  //   worksheet.addRow([]);
  //   function getWeekDates(
  //     startDate: Date,
  //     weekNumber: number
  //   ): { start: string; end: string } {
  //     const start = new Date(startDate);
  //     start.setDate(start.getDate() + (weekNumber - 1) * 7);
  //     const end = new Date(start);
  //     end.setDate(end.getDate() + 6);
  //     return {
  //       start: format(start, "dd-MM-yyyy"),
  //       end: format(end, "dd-MM-yyyy"),
  //     };
  //   }
  //   const weekHeaders = Array.from({ length: 12 }, (_, i) => {
  //     const weekDates = getWeekDates(course?.cohortStartDate, i + 1);
  //     return `Week ${i + 1} (${weekDates.start} To ${weekDates.end})`;
  //   });
  //   worksheet.getRow(10).values = [
  //     "Student ID",
  //     "Student Name",
  //     ...weekHeaders,
  //     "Overall Attendance (%)",
  //     "Authorized/Unauthorized",
  //     "Intervention 1",
  //     "Intervention 2",
  //     "Intervention 3",
  //   ];
  //   worksheet.getRow(10).font = { bold: true };
  //   worksheet.getRow(10).alignment = { horizontal: "center" };
  //   worksheet.columns = [
  //     { key: "studentId", width: 10 },
  //     { key: "studentName", width: 20 },
  //     ...Array.from({ length: 12 }, (_, i) => ({
  //       key: `week${i + 1}`,
  //       width: 30,
  //     })),
  //     { key: "overallAttendance", width: 20 },
  //     { key: "comments", width: 30 },
  //     { key: "intervention1", width: 20 },
  //     { key: "intervention2", width: 20 },
  //     { key: "intervention3", width: 20 },
  //   ];
  //   worksheet.mergeCells("A1:E1");
  //   const students: IStudent[] = await Student.find({
  //     courseName: courseId,
  //     isActive: true,
  //   })
  //     .populate({ path: "notes", model: "Note", select: "note createdAt" })
  //     .populate({
  //       path: "numOfWarningLettersIssued",
  //       model: "WarningLetter",
  //       select: "type",
  //     })
  //     .lean();
  //   const attendanceRecords: IAttendance[] = await Attendance.find({}).lean();
  //   const attendanceMap = new Map<string, IAttendance[]>();
  //   attendanceRecords.forEach((record) => {
  //     record.records.forEach((attendance) => {
  //       const studentId = attendance.studentId.toString();
  //       if (!attendanceMap.has(studentId)) {
  //         attendanceMap.set(studentId, []);
  //       }
  //       attendanceMap.get(studentId)?.push(record);
  //     });
  //   });
  //   console.log("students", students);
  //   const studentAttendance = students.map((student) => {
  //     const studentId = student._id.toString();
  //     const records = attendanceMap.get(studentId) || [];
  //     const weeklyAttendance = Array(12)
  //       .fill(0)
  //       .map(() => ({ present: 0, total: 0 }));
  //     let overallAttendance = { present: 0, total: 0 };
  //     records.forEach((record) => {
  //       const weekNumber = getWeekNumber(record.date, course.cohortStartDate);
  //       if (weekNumber < 1 || weekNumber > 12) return;
  //       const attendance = record.records.find(
  //         (r) => r.studentId.toString() === studentId
  //       );
  //       if (attendance) {
  //         const weekIndex = weekNumber - 1;
  //         if (!weeklyAttendance[weekIndex]) {
  //           console.warn(`Skipping record with invalid week index: ${weekIndex}`);
  //           return;
  //         }
  //         weeklyAttendance[weekIndex].total++;
  //         overallAttendance.total++;
  //         if (attendance.status === "present") {
  //           weeklyAttendance[weekIndex].present++;
  //           overallAttendance.present++;
  //         }
  //       }
  //     });
  //     return {
  //       studentId: student.studentId,
  //       group: student.group,
  //       studentName: `${student.firstName} ${student.lastName}`,
  //       weeklyAttendance: weeklyAttendance.map((week) => ({
  //         percentage:
  //           week.total > 0
  //             ? ((week.present / week.total) * 100).toFixed(2)
  //             : "0.00",
  //       })),
  //       overallAttendance: Number(
  //         ((overallAttendance.present / overallAttendance.total) * 100).toFixed(2)
  //       ),
  //       comments:
  //         student.notes?.reduce(
  //           (acc, note) =>
  //             acc +
  //             `${note.note}[${dayjs(note.createdAt).format("DD MMM YYYY, HH:mm")}], `,
  //           ""
  //         ) || "",
  //       interventions: [
  //         student.numOfWarningLettersIssued.length >= 1
  //           ? "1st Warning Letter"
  //           : null,
  //         student.numOfWarningLettersIssued.length >= 2
  //           ? "2nd Warning Letter"
  //           : null,
  //         student.numOfWarningLettersIssued.length >= 3
  //           ? "3rd Warning Letter"
  //           : null,
  //       ].filter(Boolean),
  //     };
  //   });
  //   const groupAttendanceMap = new Map<string, typeof studentAttendance>();
  //   studentAttendance.forEach((student) => {
  //     const groupId = student.group.toString();
  //     if (!groupAttendanceMap.has(groupId)) {
  //       groupAttendanceMap.set(groupId, []);
  //     }
  //     groupAttendanceMap.get(groupId)?.push(student);
  //   });
  //   // Add data to the worksheet grouped by group
  //   groups.forEach((group) => {
  //     const groupId = group._id.toString();
  //     const studentsInGroup = groupAttendanceMap.get(groupId) || [];
  //     // Add group name row
  //     worksheet.addRow([`Group: ${group.name}`]).eachCell((cell) => {
  //       cell.font = { bold: true };
  //     });
  //     // Add rows for each student in the group
  //     studentsInGroup.forEach((student) => {
  //       worksheet.addRow({
  //         studentId: student.studentId,
  //         studentName: student.studentName,
  //         ...student.weeklyAttendance.reduce(
  //           (acc, week, index) => {
  //             acc[`week${index + 1}`] = Number(week.percentage);
  //             return acc;
  //           },
  //           {} as Record<string, number>
  //         ),
  //         overallAttendance: isNaN(student.overallAttendance)
  //           ? 0
  //           : student.overallAttendance,
  //         comments: student.comments,
  //         intervention1: student.interventions[0] || "",
  //         intervention2: student.interventions[1] || "",
  //         intervention3: student.interventions[2] || "",
  //       });
  //     });
  //     // Add an empty row after each group's data
  //     worksheet.addRow([]);
  //   });
  //   // for (const [index, group] of groups.entries()) {
  //   //   const groupId = group._id;
  //   //   const students: IStudent[] = await Student.find({
  //   //     group: groupId,
  //   //     isActive: true,
  //   //   })
  //   //     .populate({ path: "notes", model: "Note", select: "note createdAt" })
  //   //     .populate({
  //   //       path: "numOfWarningLettersIssued",
  //   //       model: "WarningLetter",
  //   //       select: "type",
  //   //     })
  //   //     .lean();
  //   //   const attendanceRecords: IAttendance[] = await Attendance.find({
  //   //     group: groupId,
  //   //   }).lean();
  //   //   const studentAttendance = students.map((student: IStudent) => ({
  //   //     student_id: student._id,
  //   //     studentId: student.studentId,
  //   //     studentFirstName: student.firstName,
  //   //     studentLastName: student.lastName,
  //   //     weeklyAttendance: Array(12)
  //   //       .fill(0)
  //   //       .map(() => ({ present: 0, total: 0 })),
  //   //     overallAttendance: { present: 0, total: 0 },
  //   //     comments:
  //   //       student.notes && student.notes.length > 0
  //   //         ? student.notes.reduce(
  //   //             (acc, note) =>
  //   //               acc +
  //   //               `${note.note}[${dayjs(note.createdAt).format("DD MMM YYYY, HH:mm")}], `,
  //   //             ""
  //   //           )
  //   //         : "",
  //   //     intervention1:
  //   //       student.numOfWarningLettersIssued.length >= 1
  //   //         ? "1st Warning Letter"
  //   //         : undefined,
  //   //     intervention2:
  //   //       student.numOfWarningLettersIssued.length >= 2
  //   //         ? "2nd Warning Letter"
  //   //         : undefined,
  //   //     intervention3:
  //   //       student.numOfWarningLettersIssued.length >= 3
  //   //         ? "3rd Warning Letter"
  //   //         : undefined,
  //   //   }));
  //   //   const cohortStartDate = new Date(course.cohortStartDate);
  //   //   attendanceRecords.forEach((record) => {
  //   //     const weekNumber = getWeekNumber(record.date, cohortStartDate);
  //   //     if (weekNumber < 1 || weekNumber > 12) return;
  //   //     record.records.forEach((attendance) => {
  //   //       const student: any = studentAttendance.find(
  //   //         (s) => s.student_id.toString() === attendance.studentId.toString()
  //   //       );
  //   //       if (student) {
  //   //         student.weeklyAttendance[weekNumber - 1].total++;
  //   //         student.overallAttendance.total++;
  //   //         if (attendance.status === "present") {
  //   //           student.weeklyAttendance[weekNumber - 1].present++;
  //   //           student.overallAttendance.present++;
  //   //         }
  //   //         if (attendance.reason)
  //   //           student.comments += `${student.comments ? ",\n" : ""} ${attendance.reason}[${dayjs(record.date).format("DD MMM YYYY, HH:mm")}]`;
  //   //       }
  //   //     });
  //   //   });
  //   //   const reportData = studentAttendance.map((student) => ({
  //   //     studentId: student.studentId,
  //   //     studentFirstName: student.studentFirstName,
  //   //     studentLastName: student.studentLastName,
  //   //     weeklyAttendance: student.weeklyAttendance.map((week) => ({
  //   //       percentage:
  //   //         week.total > 0
  //   //           ? ((week.present / week.total) * 100).toFixed(2)
  //   //           : "0.00",
  //   //     })),
  //   //     overallAttendance: Number(
  //   //       (
  //   //         (student.overallAttendance.present /
  //   //           student.overallAttendance.total) *
  //   //         100
  //   //       ).toFixed(2)
  //   //     ),
  //   //     comments: student.comments,
  //   //     intervention1: student.intervention1,
  //   //     intervention2: student.intervention2,
  //   //     intervention3: student.intervention3,
  //   //   }));
  //   //   // Add group name row
  //   //   const groupRow = worksheet.addRow([`Group: ${group.name}`]);
  //   //   groupRow.eachCell((cell) => (cell.font = { bold: true }));
  //   //   // Add rows for each student in the group
  //   //   reportData.forEach((data) => {
  //   //     worksheet.addRow({
  //   //       studentId: data.studentId,
  //   //       studentName: `${data.studentFirstName} ${data.studentLastName}`,
  //   //       ...data.weeklyAttendance.reduce<AttendanceAccumulator>(
  //   //         (acc, week, index) => {
  //   //           acc[`week${index + 1}`] = Number(week.percentage);
  //   //           return acc;
  //   //         },
  //   //         {}
  //   //       ),
  //   //       overallAttendance: isNaN(data.overallAttendance)
  //   //         ? 0
  //   //         : data.overallAttendance,
  //   //       comments: data.comments,
  //   //       intervention1: data.intervention1,
  //   //       intervention2: data.intervention2,
  //   //       intervention3: data.intervention3,
  //   //     });
  //   //   });
  //   //   // Add an empty row after each group's data
  //   //   worksheet.addRow([]);
  //   // }
  //   // Set response headers
  //   res.setHeader(
  //     "Content-Type",
  //     "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  //   );
  //   res.setHeader(
  //     "Content-Disposition",
  //     `attachment; filename=CourseReport_${courseId}.xlsx`
  //   );
  //   // Stream the workbook to the client
  //   await workbook.xlsx.write(res);
  //   res.end();
});

// // @desc Create Excel file with
const getCourseWithSubjectReport = asyncHandler(async (req, res, next) => {
  //   const { courseId } = req.query;
  //   if (!courseId) {
  //     res.status(400);
  //     throw new Error("Course ID is required");
  //   }
  //   // Fetch the course and all groups associated with it
  //   const course = await Course.findById(courseId).lean();
  //   if (!course) {
  //     res.status(404);
  //     throw new Error("Course not found");
  //   }
  //   const groups = await Group.find({ course: courseId }).lean();
  //   // Create a new workbook
  //   const workbook = new ExcelJS.Workbook();
  //   // Loop through each group and create a sheet
  //   for (const [index, group] of groups.entries()) {
  //     const groupId = group._id;
  //     // Fetch attendance records for the group
  //     const attendanceRecords: IAttendance[] = await Attendance.find({
  //       group: groupId,
  //     })
  //       .populate({ path: "subject", model: "Subject", select: "name code" }) // Populate subject details
  //       .lean();
  //     // Function to calculate week number
  //     // Initialize subject attendance data
  //     const subjectAttendance: Record<string, any> = {};
  //     attendanceRecords.forEach((record: any) => {
  //       const weekNumber = getWeekNumber(
  //         record.date,
  //         new Date(course.cohortStartDate)
  //       );
  //       if (weekNumber < 1 || weekNumber > 12) return; // Ignore records outside the 12-week period
  //       const subjectId = record.subject._id.toString();
  //       const subjectName = record.subject.code; // Assuming the subject has a `name` field
  //       if (!subjectAttendance[subjectId]) {
  //         subjectAttendance[subjectId] = {
  //           subjectName,
  //           weeks: Array(12)
  //             .fill(0)
  //             .map(() => ({ present: 0, total: 0 })),
  //         };
  //       }
  //       record.records.forEach((attendance: any) => {
  //         subjectAttendance[subjectId].weeks[weekNumber - 1].total++;
  //         if (attendance.status === "present") {
  //           subjectAttendance[subjectId].weeks[weekNumber - 1].present++;
  //         }
  //       });
  //     });
  //     // Add a new worksheet for the group
  //     const worksheet = workbook.addWorksheet(
  //       `Group ${group?.name?.replaceAll("/", "_")}-${index}`
  //     );
  //     // Add headers
  //     worksheet.columns = [
  //       {
  //         header: "Subject",
  //         key: "subject",
  //         width: 20,
  //       },
  //       ...Array.from({ length: 12 }, (_, i) => ({
  //         header: `Week ${i + 1} (%)`,
  //         key: `week${i + 1}`,
  //         width: 15,
  //       })),
  //     ];
  //     const courseRow = worksheet.insertRow(1, [`Course: ${course.name}`]);
  //     const groupRow = worksheet.insertRow(2, [`Group: ${group.name}`]);
  //     const generatedAtRow = worksheet.insertRow(3, [
  //       `Generated At: ${format(new Date(), "d MMMM yyyy, HH:mm")}`,
  //     ]);
  //     courseRow.eachCell((cell) => (cell.font = { bold: true }));
  //     groupRow.eachCell((cell) => (cell.font = { bold: true }));
  //     generatedAtRow.eachCell((cell) => (cell.font = { bold: true }));
  //     worksheet.mergeCells("A1:E1");
  //     // Add rows for each subject
  //     Object.values(subjectAttendance).forEach((subject) => {
  //       const row: any = {
  //         subject: subject.subjectName,
  //       };
  //       subject.weeks.forEach((week: any, index: number) => {
  //         row[`week${index + 1}`] =
  //           week.total > 0
  //             ? ((week.present / week.total) * 100).toFixed(2)
  //             : "0.00";
  //       });
  //       worksheet.addRow(row);
  //     });
  //   }
  //   // Set response headers
  //   res.setHeader(
  //     "Content-Type",
  //     "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  //   );
  //   res.setHeader(
  //     "Content-Disposition",
  //     `attachment; filename=SubjectAttendanceReport_${courseId}.xlsx`
  //   );
  //   // Stream the workbook to the client
  //   await workbook.xlsx.write(res);
  //   res.end();
});

export {
  getCourseReport,
  getCourseWithGroupsReport,
  getCourseWithSubjectReport,
};
