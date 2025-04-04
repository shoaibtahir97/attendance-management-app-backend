import {
  differenceInDays,
  eachDayOfInterval,
  endOfDay,
  format,
} from "date-fns";
import ExcelJs from "exceljs";
import { Student } from "../../models/student.model";
import { asyncHandler } from "../../utils/asyncHandler";

const getStudentReport = asyncHandler(async (req, res, next): Promise<any> => {
  const { studentId } = req.query;
  if (!studentId) {
    res.status(400);
    throw new Error("Student Id not found");
  }

  const studentReport = await Student.aggregate([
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
      },
    },
  ]);

  const workbook = new ExcelJs.Workbook();

  const colors = {
    header: "FFD9E1F2", // Light blue
    studentInfo: "FFF2F2F2", // Light gray
    semesterHeader: "FFE2EFDA", // Light green
    subjectHeader: "FFDEEBF6", // Lighter blue
    presentCell: "FFC6EFCE", // Light green
    absentCell: "FFFFC7CE", // Light red
    noDataCell: "FFFFFFFF", // White
    totalsRow: "FFBDD7EE", // Medium blue
    dayHeader: "FFFF6600",
  };

  for (const student of studentReport) {
    const worksheet = workbook.addWorksheet(student.studentName);

    // STUDENT INFO SECTION
    worksheet.addRow(["Student Information"]).eachCell((c) => {
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: colors.header },
      };
      c.font = { bold: true, size: 14 };
    });

    const infoRows = [
      ["Student Name:", student.studentName],
      ["Email:", student.email],
      ["Course:", student.courseName],
      ["Group:", student.group],
      ["Nationality:", student.nationality],
      ["Admission Date:", new Date(student.admissionDate).toLocaleDateString()],
    ];

    infoRows.forEach((row) => {
      worksheet.addRow(row).eachCell((c, colNumber) => {
        c.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: colors.studentInfo },
        };
        if (colNumber === 1) c.font = { bold: true };
      });
    });

    worksheet.addRow([]);

    // ATTENDANCE DATA SECTION
    for (const att of student.attendance) {
      // Semester header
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
            fgColor: { argb: colors.semesterHeader },
          };
          c.font = { bold: true };
        });

      worksheet.addRow([]);

      // Get date range
      const dates = eachDayOfInterval({
        start: new Date(att._id.startDate),
        end:
          differenceInDays(endOfDay(new Date()), new Date(att._id.endDate)) <= 0
            ? endOfDay(new Date())
            : new Date(att._id.endDate),
      });

      // CREATE HEADER ROW
      const header = worksheet.addRow([
        "Subject",
        ...dates.map(() => ""), // Empty placeholders for dates
        "Total Present",
        "Total Absent",
        "Percentage",
      ]);

      // Apply rich text formatting to date cells
      dates.forEach((date, index) => {
        const cell = header.getCell(index + 2); // +2 because of 1-based index and subject column

        cell.value = {
          richText: [
            {
              text: `${format(date, "EEE")}\n`,
              font: {
                bold: true,
                color: { argb: colors.dayHeader },
              },
            },
            {
              text: format(date, "MMM dd"),
              font: {
                color: { argb: "FF000000" },
              },
            },
          ],
        };
      });

      // Style the entire header row
      header.eachCell((cell, colNumber) => {
        cell.alignment = {
          horizontal: "center",
          vertical: "bottom",
          wrapText: true,
        };
        cell.font = {
          name: "Arial",
        };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: colors.subjectHeader },
        };
        cell.border = {
          top: { style: "thin" },
          left: { style: "thin" },
          bottom: { style: "thin" },
          right: { style: "thin" },
        };

        // Style the first and last columns differently if needed
        if (colNumber === 1 || colNumber > dates.length + 1) {
          cell.font = { bold: true };
        }
      });

      header.height = 30;

      // ADD SUBJECT DATA ROWS
      for (const subjectAtt of att.subjects) {
        const attendanceMap = new Map();
        subjectAtt.statusList.forEach(
          (status: { date: Date; status: string }) => {
            const dateKey = format(new Date(status.date), "yyyy-MM-dd");
            attendanceMap.set(dateKey, status.status === "present" ? "P" : "A");
          }
        );

        const dataRow = [subjectAtt.subject];
        dates.forEach((date) => {
          const dateKey = format(date, "yyyy-MM-dd");
          dataRow.push(attendanceMap.get(dateKey) || "-");
        });

        // Calculate totals
        const totalPresent = subjectAtt.statusList.filter(
          (s: { date: Date; status: string }) => s.status === "present"
        ).length;
        const totalAbsent = subjectAtt.statusList.filter(
          (s: { date: Date; status: string }) => s.status !== "present"
        ).length;
        const percentage = (totalPresent / (totalPresent + totalAbsent)) * 100;

        dataRow.push(totalPresent, totalAbsent, `${percentage.toFixed(2)}%`);

        // Add data row with styling
        const row = worksheet.addRow(dataRow);
        row.eachCell((cell, colNumber) => {
          cell.alignment = {
            horizontal: "center",
            vertical: "middle",
            wrapText: true,
          };
          cell.border = {
            top: { style: "thin" },
            left: { style: "thin" },
            bottom: { style: "thin" },
            right: { style: "thin" },
          };

          if (colNumber === 1) {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: colors.subjectHeader },
            };
            cell.font = { bold: true };
            cell.alignment = { horizontal: "left" };
          } else if (colNumber > 1 && colNumber <= dates.length + 1) {
            // Attendance cells
            const status = cell.value?.toString();
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: {
                argb:
                  status === "P"
                    ? colors.presentCell
                    : status === "A"
                      ? colors.absentCell
                      : colors.noDataCell,
              },
            };
          } else {
            // Total cells
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: colors.totalsRow },
            };
            cell.font = { bold: true };
          }
        });
      }

      worksheet.addRow([]);

      // Set column widths
      worksheet.columns = [
        { key: "subject", width: 30 },
        ...dates.map(() => ({ width: 10 })),
        { key: "present", width: 12 },
        { key: "absent", width: 12 },
        { key: "percentage", width: 12 },
      ];
    }
  }

  res.setHeader(
    "Content-Disposition",
    `attachment; filename=${studentReport[0].studentName}.xlsx`
  );

  // Stream the workbook to the client
  await workbook.xlsx.write(res);
  res.end();

  //   res.json(new APIResponse(200, studentReport));
});

export { getStudentReport };
