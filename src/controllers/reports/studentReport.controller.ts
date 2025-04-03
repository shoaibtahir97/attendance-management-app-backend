import { Student } from "../../models/student.model";
import { APIResponse } from "../../utils/APIResponse";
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
    {
      $unwind: "$courseDetails",
    },
    { $unwind: "$courseDetails.semesters" },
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
          {
            $unwind: "$records",
          },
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
          {
            $unwind: "$subject",
          },
          {
            $set: {
              statusList: {
                $sortArray: { input: "$statusList", sortBy: { date: 1 } },
              },
            },
          },
          {
            $group: {
              _id: "$subject.name",
              totalAttendance: "$totalAttendance",
              totalPresent: "$totalPresent",
              statusList: "$statusList",
            },
          },
          {
            $group: {
              _id: {
                year: "$$year",
                semester: "$$semester",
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
        studentName: "$firstName $lastName",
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

  return res.json(new APIResponse(200, studentReport));
});

export { getStudentReport };
