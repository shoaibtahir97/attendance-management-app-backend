import { endOfDay, startOfDay } from "date-fns";
import dayjs from "dayjs";
import isBetween from "dayjs/plugin/isBetween";
import isSameOrAfter from "dayjs/plugin/isSameOrAfter"; // Import isSameOrAfter plugin
import isSameOrBefore from "dayjs/plugin/isSameOrBefore"; // Import isSameOrBefore plugin
import ExcelJs, { Anchor } from "exceljs";
import mongoose from "mongoose";
import path from "path";
import { GroupReportData } from "../../@types/reports/groupReport";
import { Attendance } from "../../models/attendance.model";
import { Group } from "../../models/group.model";
import { asyncHandler } from "../../utils/asyncHandler";
import { reportColors } from "../../utils/reportColors";

dayjs.extend(isBetween);
dayjs.extend(isSameOrBefore);
dayjs.extend(isSameOrAfter);

const getGroupReport = asyncHandler(async (req, res, next): Promise<any> => {
  const id = req.params.id;
  if (!id) {
    res.status(400);
    throw new Error("Group ID not found");
  }

  const groupId = new mongoose.Types.ObjectId(id);
  const groupDoc = await Group.findById(groupId).select("isArchived");

  const buildAggregation = (studentLookupStage: any) => [
    { $match: { _id: { $in: [groupId] } } },
    {
      $lookup: {
        from: "courses",
        localField: "course",
        foreignField: "_id",
        as: "courseDetails",
      },
    },
    { $unwind: "$courseDetails" },
    { $unwind: "$courseDetails.semesters" },
    studentLookupStage,
    {
      $unwind: "$studentDetails",
    },
    {
      $lookup: {
        from: "attendances",
        let: {
          studentId: { $toObjectId: "$studentDetails._id" },
          startDate: "$courseDetails.semesters.startDate",
          endDate: "$courseDetails.semesters.endDate",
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
    {
      $group: {
        _id: {
          groupId: "$_id",
          semester: "$courseDetails.semesters.semester",
          year: "$courseDetails.semesters.year",
          startDate: "$courseDetails.semesters.startDate",
          endDate: "$courseDetails.semesters.endDate",
          breaks: "$courseDetails.semesters.breaks",
        },
        groupName: { $first: "$name" },
        courseName: { $first: "$courseDetails.name" },
        cohort: { $first: "$courseDetails.intake" },
        students: {
          $push: {
            studentId: "$studentDetails.studentId",
            firstName: "$studentDetails.firstName",
            lastName: "$studentDetails.lastName",
            dateOfBirth: "$studentDetails.DOB",
            attendance: "$studentAttendance",
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        groupId: "$_id.groupId",
        groupName: 1,
        courseName: 1,
        cohort: 1,
        semester: "$_id.semester",
        year: "$_id.year",
        startDate: "$_id.startDate",
        endDate: "$_id.endDate",
        breaks: "$_id.breaks",
        students: 1,
      },
    },
    {
      $group: {
        _id: "$groupId",
        groupName: { $first: "$groupName" },
        courseName: { $first: "$courseName" },
        cohort: { $first: "$cohort" },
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
      },
    },
  ];

  // Fetch student IDs for archived groups before building the aggregation
  let archivedGroupStudentIds: any[] = [];
  if (groupDoc?.isArchived === true) {
    archivedGroupStudentIds = await Attendance.distinct("records.studentId", {
      group: groupId,
    });
  }

  const studentLookupStage =
    groupDoc?.isArchived === true
      ? {
          $lookup: {
            from: "students",
            let: {
              studentIds: archivedGroupStudentIds,
            },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $in: ["$_id", "$$studentIds"],
                  },
                },
              },
            ],
            as: "studentDetails",
          },
        }
      : {
          $lookup: {
            from: "students",
            localField: "_id",
            foreignField: "group",
            as: "studentDetails",
          },
        };

  const groupReport: GroupReportData[] = await Group.aggregate(
    buildAggregation(studentLookupStage)
  );

  const workbook = new ExcelJs.Workbook();
  for (const group of groupReport) {
    const { cohort, courseName, groupName, semesterInfo } = group;

    const worksheet = workbook.addWorksheet(groupName);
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
    const infoRows = [
      ["Group Name:", groupName],
      ["Course:", courseName],
      ["Cohort:", dayjs(cohort).format("MMM-YYYY")],
    ];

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
          worksheet.mergeCells(worksheetRow.number, 2, worksheetRow.number, 3);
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

        // --- UPDATED LOGIC FOR COLUMNS AND HEADERS ---

        // Collect all unique (date, subject) pairs for this semester
        const uniqueDateSubjectPairs = new Map(); // Key: `${date}_${subjectCode}`, Value: { date: string, subjectCode: string }

        students?.forEach((student) => {
          student.attendance?.forEach((att) => {
            att.statusList?.forEach((status) => {
              const dateKey = dayjs(status.date).format("YYYY-MM-DD");
              const pairKey = `${dateKey}_${att.subjectCode}`;
              if (!uniqueDateSubjectPairs.has(pairKey)) {
                uniqueDateSubjectPairs.set(pairKey, {
                  date: dateKey,
                  subjectCode: att.subjectCode,
                  isBreak: false, // Default to false, check against breaks later
                });
              }
            });
          });
        });

        // Convert map to array and sort: first by date, then by subject code
        const sortedDateSubjectColumns = Array.from(
          uniqueDateSubjectPairs.values()
        ).sort((a, b) => {
          const dateComparison = dayjs(a.date).diff(dayjs(b.date));
          if (dateComparison !== 0) {
            return dateComparison;
          }
          return a.subjectCode.localeCompare(b.subjectCode);
        });

        // Check for breaks for each specific date (not week-based)
        sortedDateSubjectColumns.forEach((pair) => {
          // Initialize break properties to false and null for each pair
          pair.isBreak = false;
          pair.breakName = null;

          if (breaks && breaks.length > 0) {
            breaks.forEach((br) => {
              // Ensure break dates are valid

              if (!br.startDate || !br.endDate) return;

              // Convert all dates to start-of-day in local time for consistent comparison
              const classDate = startOfDay(new Date(pair.date));
              const breakStart = startOfDay(new Date(br.startDate));
              const breakEnd = endOfDay(new Date(br.endDate)); // Cover entire end day

              // Check if classDate falls within the break interval
              console.log(
                "condition",
                classDate.getTime() <= breakEnd.getTime() &&
                  classDate.getTime() >= breakStart.getTime()
              );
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

        console.log("sortedDateSubjectColumns", sortedDateSubjectColumns);

        // Header Rows: Subject in first row, Date in second row
        const headerRow1Data = ["Student ID", "First Name", "Last Name", "DOB"];
        const headerRow2Data = ["", "", "", ""];

        sortedDateSubjectColumns.forEach((pair) => {
          if (pair.isBreak) {
            // For dates within a break, show break info
            headerRow1Data.push(`BREAK: ${pair.breakName}`);
            headerRow2Data.push(dayjs(pair.date).format("YYYY-MM-DD")); // Still show the date
          } else {
            headerRow1Data.push(pair.subjectCode);
            headerRow2Data.push(dayjs(pair.date).format("YYYY-MM-DD"));
          }
        });

        // Add summary headers at the end
        headerRow1Data.push("Total Classes", "Present", "Percentage");
        headerRow2Data.push("", "", ""); // Empty cells for summary

        // Add header rows with styling
        const headerRow1 = worksheet.addRow(headerRow1Data);
        const headerRow2 = worksheet.addRow(headerRow2Data);

        // Style header rows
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

        // Apply specific styling for break date columns
        let colIndexOffset = 4; // Start after DOB
        sortedDateSubjectColumns.forEach((pair) => {
          if (pair.isBreak) {
            // Apply break styling to both header cells for this column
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

        // Student Rows
        students?.forEach((student) => {
          let totalClasses = 0;
          let presentClasses = 0;
          const rowData = [
            student.studentId,
            student.firstName,
            student.lastName,
            dayjs(student.dateOfBirth).format("YYYY-MM-DD"),
          ];

          const studentAttendanceMap = new Map(); // Key: `${date}_${subjectCode}`
          student.attendance?.forEach((att) => {
            att.statusList?.forEach((status) => {
              const pairKey = `${dayjs(status.date).format("YYYY-MM-DD")}_${att.subjectCode}`;
              studentAttendanceMap.set(
                pairKey,
                status.status?.[0]?.toUpperCase() || ""
              );
            });
          });

          sortedDateSubjectColumns.forEach((pair) => {
            const attendanceDate = dayjs(pair.date).startOf("day");
            // console.log("breaks", breaks);
            const matchedBreak = breaks?.find((br) => {
              const breakStart = dayjs(br.startDate).startOf("day");
              const breakEnd = dayjs(br.endDate).endOf("day");
              return (
                attendanceDate.isSameOrAfter(breakStart) &&
                attendanceDate.isSameOrBefore(breakEnd)
              );
            });
            // console.log("matchedBreak", matchedBreak);

            if (matchedBreak) {
              // If it's a break, set the cell value to the break reason
              rowData.push(matchedBreak.reason || "Break");
            } else {
              // Otherwise, get the actual attendance status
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

          // Add summary data
          rowData.push(totalClasses.toString());
          rowData.push(presentClasses.toString());
          rowData.push(
            totalClasses > 0
              ? ((presentClasses / totalClasses) * 100).toFixed(2) + "%"
              : "N/A"
          );

          const studentRow = worksheet.addRow(rowData);

          // Style student row cells
          studentRow.eachCell((cell, colNumber) => {
            cell.border = {
              top: { style: "thin" },
              left: { style: "thin" },
              bottom: { style: "thin" },
              right: { style: "thin" },
            };

            // Calculate the index relative to the attendance columns
            const attendanceColIndex = colNumber - 1 - 4; // Adjust for 0-indexed and fixed columns

            if (
              attendanceColIndex >= 0 &&
              attendanceColIndex < sortedDateSubjectColumns.length
            ) {
              const currentPair = sortedDateSubjectColumns[attendanceColIndex];

              if (currentPair.isBreak) {
                // If it's a break column, apply break styling and set value to reason
                cell.fill = {
                  type: "pattern",
                  pattern: "solid",
                  fgColor: { argb: reportColors.noDataCell }, // Or a specific break cell color
                };
                // The value is already set in rowData.push(matchedBreak.reason || "Break");
                // So no need to explicitly set cell.value here
              } else {
                // Not a break column, apply attendance status styling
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
                  // For missing data on non-break days
                  cell.fill = {
                    type: "pattern",
                    pattern: "solid",
                    fgColor: { argb: reportColors.noDataCell },
                  };
                }
              }
            }
          });

          // Format summary cells (last 3 columns)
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
        });

        // Set column widths
        const defaultAttendanceColumnWidth = 10;
        worksheet.columns = [
          { width: 12 }, // Student ID
          { width: 15 }, // First Name
          { width: 15 }, // Last Name
          { width: 12 }, // DOB
          // Dynamically set widths for each date-subject column
          ...Array(sortedDateSubjectColumns.length).fill({
            width: defaultAttendanceColumnWidth,
          }),
          { width: 12 }, // Total Classes
          { width: 12 }, // Present
          { width: 12 }, // Percentage
        ];

        // Freeze panes (header rows and student info columns)
        worksheet.views = [
          { state: "frozen", xSplit: 4, ySplit: headerRow2.number }, // Freeze after second header row
        ];

        // Add borders to the entire data range
        const lastRow = worksheet.lastRow?.number || 0;
        if (lastRow > 0) {
          for (let r = headerRow1.number; r <= lastRow; r++) {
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

        worksheet.addRow([]); // spacing between semesters
      }
    }
  }

  res.setHeader(
    "Content-Disposition",
    `attachment; filename=${groupReport[0]?.groupName}.xlsx`
  );

  // Stream the workbook to the client
  await workbook.xlsx.write(res);
  res.end();
});

export { getGroupReport };
