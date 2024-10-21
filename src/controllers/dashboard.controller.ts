import { TimeTable } from "../models/timeTable.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";

// @desc Get Dashboard
// @route GET /api/v1/dashboard
// @access Private

const getDashboard = asyncHandler(async (req, res): Promise<any> => {
  const { _id } = req.user;

  const timeTable = await TimeTable.aggregate([
    { $unwind: "$entries" },

    // Match the specific teacher by _id
    { $match: { "entries.teacher": _id } },

    // Populate the group name
    {
      $lookup: {
        from: "groups", // The collection name for groups
        localField: "group",
        foreignField: "_id",
        as: "group",
      },
    },
    { $unwind: "$group" }, // Unwind to get a single group object instead of an array

    // Populate the subject name inside entries
    {
      $lookup: {
        from: "subjects", // The collection name for subjects
        localField: "entries.subject",
        foreignField: "_id",
        as: "entries.subject",
      },
    },
    { $unwind: "$entries.subject" }, // Unwind to get a single subject object

    // Populate the teacher name inside entries
    {
      $lookup: {
        from: "users", // The collection name for teachers
        localField: "entries.teacher",
        foreignField: "_id",
        as: "entries.teacher",
      },
    },
    { $unwind: "$entries.teacher" }, // Unwind to get a single teacher object

    // Group the results back by timetable `_id`
    {
      $group: {
        _id: "$_id",
        group: { $first: { _id: "$group._id", name: "$group.name" } }, // Keep the group _id and name
        entries: {
          $push: {
            _id: "$entries._id",
            dayOfWeek: "$entries.dayOfWeek",
            startTime: "$entries.startTime",
            endTime: "$entries.endTime",
            subject: {
              _id: "$entries.subject._id",
              name: "$entries.subject.name",
            }, // Keep the subject _id and name
            teacher: {
              _id: "$entries.teacher._id",
              firstName: "$entries.teacher.firstName",
              lastName: "$entries.teacher.lastName",
            }, // Keep teacher _id and name
          },
        },
        createdAt: { $first: "$createdAt" },
        updatedAt: { $first: "$updatedAt" },
      },
    },
  ]);

  const response = {
    timeTable,
  };

  res.json(new APIResponse(200, response));
});

export { getDashboard };
