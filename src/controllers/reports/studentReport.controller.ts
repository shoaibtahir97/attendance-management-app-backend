import {
  differenceInDays,
  eachDayOfInterval,
  endOfDay,
  format,
} from "date-fns";
import ExcelJs, { Anchor } from "exceljs";
import path from "path";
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

    worksheet.addRow([]); // Empty row

    for (const att of student.attendance) {
      // Add semester info with background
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

      worksheet.addRow([]); // Empty row

      // First collect all dates across all subjects in this semester
      const allDates = eachDayOfInterval({
        start: new Date(att._id.startDate),
        end:
          differenceInDays(endOfDay(new Date()), new Date(att._id.endDate)) <= 0
            ? endOfDay(new Date())
            : new Date(att._id.endDate),
      }).map((date) => format(date, "yyyy-MM-dd"));

      // Create a single header row with dates for all subjects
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
          fgColor: { argb: colors.subjectHeader },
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
      for (const subjectAtt of att.subjects) {
        const attendanceMap = new Map();
        subjectAtt.statusList.forEach(
          (status: { date: Date; status: string }) => {
            const dateKey = format(new Date(status.date), "yyyy-MM-dd");
            attendanceMap.set(dateKey, status.status === "present" ? "P" : "A");
          }
        );

        // Create data row with attendance
        const dataRow = [subjectAtt.subject];
        allDates.forEach((date) => {
          const status = attendanceMap.get(date);
          dataRow.push(status || "-");
        });

        // Calculate totals
        const totalPresent = subjectAtt.statusList.reduce(
          (acc: number, cur: { date: Date; status: string }) => {
            return cur.status === "present" ? acc + 1 : acc;
          },
          0
        );

        const totalAbsent = subjectAtt.statusList.reduce(
          (acc: number, cur: { date: Date; status: string }) => {
            return cur.status !== "present" ? acc + 1 : acc;
          },
          0
        );

        const percentage =
          ((totalPresent / (totalPresent + totalAbsent)) * 100).toFixed(2) +
          "%";

        dataRow.push(totalPresent, totalAbsent, percentage);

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
              fgColor: { argb: colors.subjectHeader },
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
                    ? colors.presentCell
                    : status === "A"
                      ? colors.absentCell
                      : colors.noDataCell,
              },
            };
          } else if (colNumber > allDates.length + 1) {
            // Total cells
            c.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: colors.totalsRow },
            };
            c.font = { bold: true };
          }
        });
      }

      worksheet.addRow([]); // Empty row between semesters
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

  //   res.json(new APIResponse(200, studentReport));
});

export { getStudentReport };
