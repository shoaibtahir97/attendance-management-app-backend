import mongoose, { FlattenMaps, Types } from "mongoose";
import { AttendanceReport, ChartData } from "../@types/attendanceReport";
import { Attendance } from "../models/attendance.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
import { Student } from "../models/student.model";

const { ObjectId } = mongoose.Types;
// @desc Get Attendance Report
// @route GET /api/v1/reports/attendance
// @access Private/Admin
// const getAttendanceReport = asyncHandler(
//   async (req, res, next): Promise<any> => {
//     const { student, groups, attendanceStatus, startDate, endDate } = req.query;

//     // const groupIds = (groups as string[]).map(
//     //   (id) => new mongoose.Types.ObjectId(id)
//     // );
//     const matchConditions: any = {
//       date: {
//         $gte: new Date(startDate as string),
//         $lte: new Date(endDate as string),
//       },
//     };

//     if (student) {
//       matchConditions["records.studentId"] = student;
//     }

//     if (attendanceStatus?.length ?? 0 > 0) {
//       matchConditions["records.status"] = { $in: attendanceStatus };
//     }

//     if (groups?.length ?? 0 > 0) {
//       matchConditions["group"] = { $in: groups };
//     }

//     console.log("matchConditions", matchConditions);

//     // const attendanceData = await Attendance.aggregate([
//     //   { $match: matchConditions },

//     //   { $unwind: "$records" },

//     //   {
//     //     $lookup: {
//     //       from: "students",
//     //       localField: "records.studentId",
//     //       foreignField: "_id",
//     //       as: "studentInfo",
//     //     },
//     //   },

//     //   { $unwind: "$studentInfo" },

//     //   {
//     //     $project: {
//     //       _id: 1,
//     //       date: 1,
//     //       group: 1,
//     //       subject: 1,
//     //       "records.status": 1,
//     //       "studentInfo.firstName": 1,
//     //       "studentInfo.lastName": 1,
//     //     },
//     //   },

//     //   {
//     //     $group: {
//     //       _id: "$records.studentId",
//     //       studentName: {
//     //         $first: {
//     //           $concat: ["$studentInfo.firstName", " ", "$studentInfo.lastName"],
//     //         },
//     //       },
//     //       totalClasses: { $sum: 1 },
//     //       presentCount: {
//     //         $sum: { $cond: [{ $eq: ["$records.status", "present"] }, 1, 0] },
//     //       },
//     //       absentCount: {
//     //         $sum: { $cond: [{ $eq: ["$records.status", "absent"] }, 1, 0] },
//     //       },
//     //       lateCount: {
//     //         $sum: { $cond: [{ $eq: ["$records.status", "late"] }, 1, 0] },
//     //       },
//     //     },
//     //   },

//     //   {
//     //     $addFields: {
//     //       presentPercentage: {
//     //         $multiply: [{ $divide: ["$presentCount", "$totalClasses"] }, 100],
//     //       },
//     //       absentPercentage: {
//     //         $multiply: [{ $divide: ["$absentCount", "$totalClasses"] }, 100],
//     //       },
//     //     },
//     //   },
//     // ]);

//     // const attendanceData = await Attendance.aggregate([
//     //   { $match: matchConditions },

//     //   { $unwind: "$records" },

//     // //   {
//     // //     $lookup: {
//     // //       from: "students", // Collection name
//     // //       localField: "records.studentId", // studentId in records
//     // //       foreignField: "_id", // _id in Student collection
//     // //       as: "studentInfo",
//     // //     },
//     // //   },

//     // //   { $unwind: "$studentInfo" },

//     //   {
//     //     $project: {
//     //       _id: 1,
//     //       date: 1,
//     //       group: 1,
//     //       subject: 1,
//     //       "records.status": 1,
//     //       "studentInfo.name": 1, // Include student name
//     //     },
//     //   },
//     //   // Group by student to get attendance percentage
//     //   {
//     //     $group: {
//     //       _id: "$records.studentId",
//     //       //   studentName: { $first: "$studentInfo.studentId" },
//     //       totalClasses: { $sum: 1 },
//     //       presentCount: {
//     //         $sum: { $cond: [{ $eq: ["$records.status", "present"] }, 1, 0] },
//     //       },
//     //       absentCount: {
//     //         $sum: { $cond: [{ $eq: ["$records.status", "absent"] }, 1, 0] },
//     //       },
//     //       lateCount: {
//     //         $sum: { $cond: [{ $eq: ["$records.status", "late"] }, 1, 0] },
//     //       },
//     //     },
//     //   },
//     //   // Calculate percentages
//     //   {
//     //     $addFields: {
//     //       presentPercentage: {
//     //         $multiply: [{ $divide: ["$presentCount", "$totalClasses"] }, 100],
//     //       },
//     //       absentPercentage: {
//     //         $multiply: [{ $divide: ["$absentCount", "$totalClasses"] }, 100],
//     //       },
//     //     },
//     //   },
//     // ]);

//     const attendanceData = await Attendance.aggregate([
//       { $match: matchConditions },
//       { $unwind: "$records" },
//       // Lookup to fetch student firstName and lastName from the Student collection
//       {
//         $lookup: {
//           from: "students", // Collection name
//           localField: "records.studentId", // studentId in records
//           foreignField: "_id", // _id in Student collection
//           as: "studentInfo",
//         },
//       },
//       { $unwind: "$studentInfo" },
//       // Concatenate firstName and lastName into a full name
//       {
//         $addFields: {
//           studentName: {
//             $concat: ["$studentInfo.firstName", " ", "$studentInfo.lastName"],
//           },
//         },
//       },

//       // Group by student to get attendance percentage
//       {
//         $group: {
//           _id: "$records.student",
//           studentName: { $first: "$studentName" },
//           totalClasses: { $sum: 1 },
//           presentCount: {
//             $sum: { $cond: [{ $eq: ["$records.status", "present"] }, 1, 0] },
//           },
//           absentCount: {
//             $sum: { $cond: [{ $eq: ["$records.status", "absent"] }, 1, 0] },
//           },
//           lateCount: {
//             $sum: { $cond: [{ $eq: ["$records.status", "late"] }, 1, 0] },
//           },
//         },
//       },
//       // Calculate percentages
//       {
//         $addFields: {
//           presentPercentage: {
//             $multiply: [{ $divide: ["$presentCount", "$totalClasses"] }, 100],
//           },
//           absentPercentage: {
//             $multiply: [{ $divide: ["$absentCount", "$totalClasses"] }, 100],
//           },
//         },
//       },
//       // Project only the required fields
//       {
//         $project: {
//           _id: 1,
//           date: 1,
//           group: 1,
//           subject: 1,
//           "records.status": 1,
//           studentName: 1, // Include the concatenated name
//         },
//       },
//     ]);

//     // const attendanceReport = await Attendance.find(queryObj)
//     //   .populate("group", "name") // Populate group details
//     //   //   .populate("subject", "name") // Populate subject details
//     //   //   .populate("user", "firstName lastName") // Populate teacher details
//     //   .populate("records.studentId", "name studentID") // Populate student details
//     //   .lean();

//     // const groupedData = processAttendanceForCharts(attendanceReport);

//     if (attendanceData) {
//       res.json(new APIResponse(200, attendanceData));
//     } else {
//       res.status(400);
//       throw new Error("Resource not found");
//     }
//   }
// );

// const getAttendanceReport = asyncHandler(async (req, res): Promise<any> => {
//   try {
//     const { startDate, endDate, group, attendanceStatus } = req.body;

//     // Build match conditions for Mongoose query
//     let matchConditions: any = {
//       date: {
//         $gte: new Date(startDate as string),
//         $lte: new Date(endDate as string),
//       },
//       // group: { $in: group },   \\\\\\\\''
//     };

//     if (attendanceStatus) {
//       matchConditions["records.status"] = { $in: attendanceStatus };
//     }

//     // Fetch attendance records and populate student details
//     const attendanceRecords = await Attendance.find(matchConditions)
//       .populate({
//         path: "records.studentId",
//         select: "firstName lastName", // Only fetch firstName and lastName
//         model: "Student",
//       })
//       .exec();

//     // Process data to calculate attendance percentages
//     const studentAttendanceMap: any = {};

//     attendanceRecords.forEach((attendance) => {
//       attendance.records.forEach(async (record) => {
//         const studentId = record.studentId.toString();

//         const student = await Student.findById(studentId);

//         const studentName = `${student?.firstName} ${student?.lastName}`;

//         if (!studentAttendanceMap[studentId]) {
//           studentAttendanceMap[studentId] = {
//             studentId,
//             studentName,
//             totalClasses: 0,
//             presentCount: 0,
//             absentCount: 0,
//             lateCount: 0,
//           };
//         }

//         // Update counts based on attendance status
//         studentAttendanceMap[studentId].totalClasses += 1;
//         if (record.status === "present") {
//           studentAttendanceMap[studentId].presentCount += 1;
//         } else if (record.status === "absent") {
//           studentAttendanceMap[studentId].absentCount += 1;
//         } else if (record.status === "leave") {
//           studentAttendanceMap[studentId].lateCount += 1;
//         }
//       });
//     });

//     // Calculate percentages and prepare response
//     const attendanceReport = Object.values(studentAttendanceMap).map(
//       (student: any) => {
//         const presentPercentage =
//           (student.presentCount / student.totalClasses) * 100;
//         const absentPercentage =
//           (student.absentCount / student.totalClasses) * 100;

//         return {
//           studentId: student.studentId,
//           studentName: student.studentName,
//           totalClasses: student.totalClasses,
//           presentPercentage,
//           absentPercentage,
//           lateCount: student.lateCount, // You can add late percentage if needed
//         };
//       }
//     );

//     // Send response
//     return res.json({ data: attendanceReport });
//   } catch (error) {
//     return res.status(500).json({ error: error.message });
//   }
// });

const getAttendanceReport = asyncHandler(async (req, res): Promise<any> => {
  const { startDate, endDate, groups, attendanceStatus } = req.query;

  // const attendanceRecords = await Attendance.aggregate([
  //   {
  //     $match: {
  //       date: {
  //         $gte: new Date(startDate as string).toISOString(),
  //         $lte: new Date(endDate as string),
  //       },
  //       group: { $in: groups },
  //     },
  //   },
  //   {
  //     $unwind: "$records",
  //   },

  //   {
  //     $group: {
  //       _id: "$records.studentId",
  //       totalClasses: { $sum: 1 }, // Count total records (classes)
  //       presentClasses: {
  //         $sum: { $cond: [{ $eq: ["$records.status", "present"] }, 1, 0] },
  //       },
  //     },
  //   },

  //   {
  //     $project: {
  //       studentId: "$_id",
  //       attendancePercentage: {
  //         $multiply: [{ $divide: ["$presentClasses", "$totalClasses"] }, 100],
  //       },
  //     },
  //   },

  //   {
  //     $lookup: {
  //       from: "students", // Assuming you have a students collection
  //       localField: "studentId",
  //       foreignField: "_id",
  //       as: "studentInfo",
  //     },
  //   },
  //   {
  //     $unwind: "$studentInfo",
  //   },

  //   {
  //     $project: {
  //       studentId: "$studentId",
  //       name: "$studentInfo.firstName",
  //       groupId: "$studentInfo.group", // Assuming this field exists in studentInfo
  //       attendancePercentage: { $round: ["$attendancePercentage", 2] }, // Round to 2 decimal places
  //     },
  //   },
  // ]);

  const start = new Date(startDate as string).toISOString();
  const end = new Date(endDate as string).toISOString();
  const attendanceRecords = await Attendance.find({
    date: {
      $gte: start,
      $lte: end,
    },
    group: { $in: groups },
  });
  console.log("attendanceRecords", attendanceRecords);

  const students = await Student.find({ group: { $in: groups } });

  const attendanceSummary = students.map((student) => {
    const studentAttendance = attendanceRecords.flatMap((record) =>
      record.records.filter((r) => r.studentId == student._id)
    );

    const totalClasses = attendanceRecords.length;

    const presentClasses = studentAttendance.filter(
      (r) => r.status === "present"
    ).length;

    // console.log("presentClasses", presentClasses);

    // Calculate attendance percentage
    const attendancePercentage =
      totalClasses > 0 ? (presentClasses / totalClasses) * 100 : 0;

    return {
      studentId: student._id,
      name: `${student.firstName} ${student.lastName}`,
      group: student.group,
      attendance: parseFloat(attendancePercentage.toFixed(2)), // Format to two decimal places
    };
  });

  res.json(new APIResponse(200, attendanceSummary));
});

const processAttendanceForCharts = (attendanceRecords: any) => {
  const chartData: any = {
    present: 0,
    absent: 0,
    late: 0,
    weeklyAttendance: {}, // For trend line chart
  };

  attendanceRecords.forEach((record: any) => {
    if (record && record.records && record.records.length > 0) {
      record.records.forEach((studentRecord: any) => {
        if (studentRecord && studentRecord.status in chartData) {
          chartData[studentRecord.status]++;

          // Example: Group attendance by date for a weekly chart
          const date = new Date(record.date).toLocaleDateString();
          if (!chartData.weeklyAttendance[date]) {
            chartData.weeklyAttendance[date] = {
              present: 0,
              absent: 0,
              leave: 0,
            };
          }
          chartData.weeklyAttendance[date][studentRecord.status]++;
        }
      });
    }
  });

  return chartData;
};
export { getAttendanceReport };
