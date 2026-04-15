import axios from "axios";
import {
  differenceInDays,
  eachDayOfInterval,
  endOfDay,
  format,
} from "date-fns";
import ExcelJs, { Anchor } from "exceljs";
import mongoose from "mongoose";
import path from "path";
import { StudentReportData } from "../../@types/reports/studentReport";
import { Student } from "../../models/student.model";
import { asyncHandler } from "../../utils/asyncHandler";
import { reportColors } from "../../utils/reportColors";

const getStudentReport = asyncHandler(async (req, res, next): Promise<any> => {
  const { studentId } = req.query;
  if (!studentId) {
    res.status(400);
    throw new Error("Student Id not found");
  }

  const studentReport: StudentReportData[] = await Student.aggregate([
    { $match: { studentId } },
    {
      $lookup: {
        from: "groups",
        localField: "group",
        foreignField: "_id",
        as: "groupDetails",
      },
    },
    { $unwind: "$groupDetails" },
    {
      $lookup: {
        from: "notes",
        localField: "notes",
        foreignField: "_id",
        as: "notesDetail",
        pipeline: [
          {
            $lookup: {
              from: "users",
              localField: "createdBy",
              foreignField: "_id",
              as: "createdByInfo",
            },
          },
          { $unwind: "$createdByInfo" },
          {
            $addFields: {
              createdBy: {
                $concat: [
                  "$createdByInfo.firstName",
                  " ",
                  "$createdByInfo.lastName",
                ],
              },
            },
          },
          {
            $project: {
              __v: 0,
              createdByInfo: 0,
            },
          },
        ],
      },
    },
    {
      $lookup: {
        from: "courses",
        localField: "courseName",
        foreignField: "_id",
        as: "courseDetails",
      },
    },
    { $unwind: "$courseDetails" },
    { $unwind: "$courseDetails.semesters" }, // Unwind semesters to process each separately
    {
      $lookup: {
        from: "attendances",
        let: {
          studentId: { $toObjectId: "$_id" },
          startDate: "$courseDetails.semesters.startDate",
          endDate: "$courseDetails.semesters.endDate",
          year: "$courseDetails.semesters.year",
          semester: "$courseDetails.semesters.semester",
        },
        pipeline: [
          {
            $match: {
              $expr: {
                $in: ["$$studentId", "$records.studentId"],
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
              subject: "$subject.name",
              totalAttendance: 1,
              totalPresent: 1,
              statusList: 1,
            },
          },
          {
            $group: {
              _id: {
                year: "$$year",
                semester: "$$semester",
                startDate: "$$startDate",
                endDate: "$$endDate",
              },
              subjects: { $push: "$$ROOT" },
            },
          },
        ],
        as: "attendance",
      },
    },
    {
      $project: {
        _id: 0,
        studentName: { $concat: ["$firstName", " ", "$lastName"] },
        email: "$email",
        courseName: "$courseDetails.name",
        group: "$groupDetails.name",
        status: "$isActive",
        nationality: "$nationality",
        admissionDate: "$createdAt",
        currentYear: "$currentYear",
        currentSemester: "$currentSemester",
        attendance: "$attendance",
        notes: "$notesDetail",
      },
    },
  ]);

  const workbook = new ExcelJs.Workbook();

  for (const student of studentReport) {
    const {
      admissionDate,
      courseName,
      currentSemester,
      currentYear,
      email,
      group,
      nationality,
      status,
      studentName,
      attendance,
      notes,
    } = student;
    const worksheet = workbook.addWorksheet(studentName);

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

    // Insert the image spanning up to column 5
    worksheet.addImage(logoId, {
      tl: { col: 0.5, row: 0.5 } as Anchor,
      br: { col: 5.5, row: 3 } as Anchor,
    });

    // Add student info with background
    worksheet.addRow(["Student Information"]).eachCell((c) => {
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: reportColors.header },
      };
      c.font = { bold: true, size: 14 };
    });

    const infoRows = [
      ["Student Name:", studentName],
      ["Email:", email],
      ["Course:", courseName],
      ["Group:", group],
      ["Nationality:", nationality],
      ["Admission Date:", new Date(admissionDate).toLocaleDateString()],
      ["Current Year:", currentYear],
      ["Current Semester:", currentSemester],
    ];

    infoRows.forEach((row) => {
      worksheet.addRow(row).eachCell((c, colNumber) => {
        c.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: reportColors.studentInfo },
        };
        if (colNumber === 1) c.font = { bold: true };
      });
    });

    worksheet.addRow([]); // Empty row

    worksheet.addRow(["Attendance Information"]).eachCell((c) => {
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: reportColors.header },
      };
      c.font = { bold: true, size: 14 };
    });
    if (attendance && attendance.length > 0) {
      for (const att of attendance) {
        worksheet
          .addRow([
            `Semester ${att._id.semester}, Year ${att._id.year}`,
            `From: ${new Date(att._id.startDate).toLocaleDateString()}`,
            `To: ${new Date(att._id.endDate).toLocaleDateString()}`,
          ])
          .eachCell((c) => {
            c.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: reportColors.semesterHeader },
            };
            c.font = { bold: true };
          });

        // Add semester info with background
        const labels = att?.subjects?.map((sub) => sub.subject);
        const totalAttendance = att.subjects?.map((sub) => sub.totalAttendance);
        const totalPresent = att.subjects?.map((sub) => sub.totalPresent);
        const chartConfig = {
          type: "bar",
          data: {
            labels,
            datasets: [
              {
                label: "Total Attendance",
                data: [...(totalAttendance as []), 0],
                backgroundColor: "rgba(100, 149, 237, 0.7)",
              },
              {
                label: "Total Present",
                data: [...(totalPresent as []), 0],
                backgroundColor: "rgba(60, 179, 113, 0.7)",
              },
            ],
          },
          options: {
            plugins: {
              title: {
                display: true,
                text: "Attendance by Subject",
                font: { size: 16 },
              },
              legend: {
                position: "top",
                labels: { font: { size: 12 } },
              },
            },
            responsive: true,
            scales: {
              y: {
                beginAtZero: true, // This should already be there
                min: 0, // Add this to force starting at 0
                ticks: {
                  precision: 0,
                  stepSize: 1, // Ensures whole numbers
                },
              },
              x: {
                ticks: {
                  autoSkip: false,
                  maxRotation: 45,
                  minRotation: 45,
                },
              },
            },
          },
        };

        const { data: chartImageBuffer } = await axios.post(
          "https://quickchart.io/chart",
          {
            chart: chartConfig,
            width: 800, // Increased width for better readability
            height: 500, // Increased height
            format: "png",
            backgroundColor: "transparent",
          },
          { responseType: "arraybuffer", timeout: 10000 }
        );

        const imageId = workbook.addImage({
          buffer: chartImageBuffer,
          extension: "png",
        });
        const lastRowNumber = worksheet.lastRow ? worksheet.lastRow.number : 0;
        worksheet.addImage(imageId, {
          tl: { col: 0, row: lastRowNumber + 1 } as Anchor,
          br: { col: 8, row: lastRowNumber + 30 } as Anchor, // Adjusted positioning
        });

        for (let i = 0; i < 3; i++) worksheet.addRow([]);

        worksheet.addRow([]); // Empty row

        const allDates = eachDayOfInterval({
          start: new Date(att._id.startDate),
          end:
            differenceInDays(endOfDay(new Date()), new Date(att._id.endDate)) <=
            0
              ? endOfDay(new Date())
              : new Date(att._id.endDate),
        }).map((date) => format(date, "yyyy-MM-dd"));

        const headerRow = ["Subject"];
        allDates.forEach((date) => {
          headerRow.push(
            `${format(new Date(date), "EEE")} \n ${format(new Date(date), "MMM dd")}`
          );
        });
        headerRow.push("Total Present", "Total Absent", "Percentage");

        // Add the single header row with styling
        worksheet.addRow(headerRow).eachCell((c) => {
          c.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: reportColors.subjectHeader },
          };
          c.font = { bold: true };
          c.alignment = { horizontal: "center", vertical: "middle" };
          c.border = {
            top: { style: "thin" },
            left: { style: "thin" },
            bottom: { style: "thin" },
            right: { style: "thin" },
          };
        });

        // Now process each subject
        if (att && att.subjects && att.subjects.length > 0) {
          for (const subjectAtt of att.subjects) {
            const attendanceMap = new Map();
            subjectAtt?.statusList?.forEach((status) => {
              const dateKey = format(new Date(status.date), "yyyy-MM-dd");
              attendanceMap.set(
                dateKey,
                status.status === "present" ? "P" : "A"
              );
            });

            // Create data row with attendance
            const dataRow = [subjectAtt.subject];
            allDates.forEach((date) => {
              const status = attendanceMap.get(date);
              dataRow.push(status || "-");
            });

            // Calculate totals
            const totalPresent = subjectAtt?.statusList?.reduce(
              (acc: number, cur) => {
                return cur.status === "present" ? acc + 1 : acc;
              },
              0
            ) as number;

            const totalAbsent = subjectAtt?.statusList?.reduce(
              (acc: number, cur) => {
                return cur.status !== "present" ? acc + 1 : acc;
              },
              0
            ) as number;

            const percentage =
              ((totalPresent / (totalPresent + totalAbsent)) * 100).toFixed(2) +
              "%";

            dataRow.push(
              totalPresent.toString(),
              totalAbsent.toString(),
              percentage
            );

            // Add data row with conditional formatting
            const dataRowObj = worksheet.addRow(dataRow);
            dataRowObj.eachCell((c, colNumber) => {
              c.alignment = { horizontal: "center", vertical: "middle" };
              c.border = {
                top: { style: "thin" },
                left: { style: "thin" },
                bottom: { style: "thin" },
                right: { style: "thin" },
              };

              if (colNumber === 1) {
                c.fill = {
                  type: "pattern",
                  pattern: "solid",
                  fgColor: { argb: reportColors.subjectHeader },
                };
                c.font = { bold: true };
                c.alignment = { horizontal: "left" };
              } else if (colNumber > 1 && colNumber <= allDates.length + 1) {
                // Attendance cells
                const status = c.value?.toString();
                c.fill = {
                  type: "pattern",
                  pattern: "solid",
                  fgColor: {
                    argb:
                      status === "P"
                        ? reportColors.presentCell
                        : status === "A"
                          ? reportColors.absentCell
                          : reportColors.noDataCell,
                  },
                };
              } else if (colNumber > allDates.length + 1) {
                // Total cells
                c.fill = {
                  type: "pattern",
                  pattern: "solid",
                  fgColor: { argb: reportColors.totalsRow },
                };
                c.font = { bold: true };
              }
            });
          }
        }

        worksheet.addRow([]); // Empty row between semesters
      }
    }

    worksheet.addRow([]);

    worksheet.addRow(["Notes"]).eachCell((c) => {
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: reportColors.header },
      };
      c.font = { bold: true, size: 14 };
    });

    const notesHeader = worksheet.addRow([
      "Date",
      "Created By",
      "Note",
      "Attachments",
    ]);
    notesHeader.eachCell((c) => {
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: reportColors.subjectHeader },
      };
      c.font = { bold: true };
      c.alignment = { horizontal: "center", vertical: "middle" };
      c.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    });

    if (notes && notes.length > 0) {
      for (const note of notes) {
        const noteRow = worksheet.addRow([
          format(note.updatedAt, "yyyy-MM-dd"),
          note.createdBy ? note.createdBy : "N/A",
          note.note,
          note.noteAttachment ? "View Attachment" : "None",
        ]);

        noteRow.eachCell((cell, colNumber) => {
          cell.alignment = {
            horizontal: colNumber === 3 ? "left" : "center",
            vertical: "middle",
            wrapText: true,
          };
          cell.border = {
            top: { style: "thin" },
            left: { style: "thin" },
            bottom: { style: "thin" },
            right: { style: "thin" },
          };

          // Alternate row reportColors
          if (noteRow.number % 2 === 0) {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFF2F2F2" },
            };
          }

          // Make attachment cell a clickable hyperlink
          if (colNumber === 4 && note.noteAttachment) {
            cell.value = {
              text: "View Attachment",
              hyperlink: note.noteAttachment,
            };
            cell.font = { color: { argb: "FF0000FF" }, underline: true };
          }
        });

        // Set height for note row to accommodate wrapped text
        noteRow.height = 30;

        const noteColumn = worksheet.getColumn(3); // Note column
        noteColumn.width = Math.max(
          Math.min(Math.max(...notes.map((n) => n.note?.length || 0)) + 2, 10),
          50
        );
      }
    } else {
      worksheet.addRow(["No notes available"]).eachCell((c) => {
        c.alignment = { horizontal: "center" };
        c.font = { italic: true };
      });
    }

    // Auto-fit columns with minimum width
    worksheet.columns.forEach((column) => {
      const lengths = column?.values?.map((v) =>
        v ? v.toString().length : 0
      ) as number[];
      const maxLength = Math.max(
        ...lengths.filter((v) => typeof v === "number")
      );
      column.width = Math.min(Math.max(maxLength + 2, 10), 30);
    });
  }

  res.setHeader(
    "Content-Disposition",
    `attachment; filename=${studentReport[0]?.studentName}.xlsx`
  );

  // Stream the workbook to the client
  await workbook.xlsx.write(res);
  res.end();

  // res.json(new APIResponse(200, studentReport));
});

const getStudentResultReport = asyncHandler(
  async (req, res, next): Promise<any> => {
    const {
      studentId,
      name,
      group,
      course,
      subject,
      isRepeating,
      hasPassed: passStatus,
      status,
    } = req.query;

    const queryObj: any = {};

    if (name) {
      const queryName = name as string;
      queryObj.$or = [
        {
          firstName: new RegExp(queryName?.trim()?.toLowerCase(), "i"),
        },
        { lastName: new RegExp(queryName as string, "i") },
      ].filter((condition) => condition !== undefined);
    }

    if (studentId) queryObj.studentId = studentId;
    if (group) queryObj.group = new mongoose.Types.ObjectId(group as string);
    if (course) queryObj.course = new mongoose.Types.ObjectId(course as string);

    if (status) queryObj.status = status;

    console.log("queryObj", queryObj);

    const studentResults = await Student.aggregate([
      { $match: queryObj },
      {
        $lookup: {
          from: "courses",
          localField: "courseName",
          foreignField: "_id",
          as: "courseDetails",
        },
      },
      { $unwind: "$courseDetails" },
      {
        $lookup: {
          from: "groups",
          localField: "group",
          foreignField: "_id",
          as: "groupDetails",
        },
      },
      { $unwind: "$groupDetails" },
      {
        $project: {
          _id: 0,
          idNumber: "$studentId",
          firstName: 1,
          lastName: 1,
          course: "$courseDetails.name",
          year: "$currentYear",
          cohort: "$courseDetails.intake",
          group: "$groupDetails.name",
          result: "$status",
        },
      },
    ]);

    const workbook = new ExcelJs.Workbook();
    const worksheet = workbook.addWorksheet("Student Results");

    // Add header row
    const headerRow = worksheet.addRow([
      "ID Number",
      "First Name",
      "Last Name",
      "Course",
      "Year",
      "Cohort",
      "Group",
      "Result",
    ]);
    headerRow.eachCell((c) => {
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: reportColors.header },
      };
      c.font = { bold: true };
      c.alignment = { horizontal: "center", vertical: "middle" };
      c.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    });

    // Add data rows
    studentResults.forEach((student) => {
      const dataRow = worksheet.addRow([
        student.idNumber,
        student.firstName,
        student.lastName,
        student.course,
        student.year,
        student.cohort,
        student.group,
        student.result,
      ]);
      dataRow.eachCell((c) => {
        c.alignment = { horizontal: "center", vertical: "middle" };
        c.border = {
          top: { style: "thin" },
          left: { style: "thin" },
          bottom: { style: "thin" },
          right: { style: "thin" },
        };
      });
    });

    // Auto-fit columns
    worksheet.columns.forEach((column) => {
      const lengths = column?.values?.map((v) =>
        v ? v.toString().length : 0
      ) as number[];
      const maxLength = Math.max(
        ...lengths.filter((v) => typeof v === "number")
      );
      column.width = Math.min(Math.max(maxLength + 2, 10), 30);
    });

    res.setHeader(
      "Content-Disposition",
      "attachment; filename=StudentResultReport.xlsx"
    );

    await workbook.xlsx.write(res);
    res.end();
  }
);

export { getStudentReport, getStudentResultReport };
