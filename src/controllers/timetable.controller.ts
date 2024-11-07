import dayjs from "dayjs";
import fs from "fs";
import xlsx from "xlsx";
import { CoverClass } from "../models/coverClass.model";
import { Group } from "../models/group.model";
import { Subject } from "../models/subject.model";
import { TimeTable } from "../models/timeTable.model";
import { User } from "../models/user.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
import { convertExcelTime } from "../utils/formatDateTime";

// @desc Upload Timetable
// @route POST /api/v1/calendar/upload
// @access Private/Admin
const uploadTimeTable = asyncHandler(async (req, res, next): Promise<any> => {
  const files = req.files as { [fieldname: string]: Express.Multer.File[] };
  const file: string = files?.timetable?.[0]?.path!;
  const workbook = xlsx.readFile(file);
  const sheetName = workbook?.SheetNames[0];
  const sheet = workbook.Sheets[sheetName!];
  const worksheet: any = xlsx.utils.sheet_to_json(sheet!);

  const bulkOperations: any[] = [];
  for (const row of worksheet) {
    const { group, dayOfWeek, subject, teacher, startTime, endTime, room } =
      row;
    const [teacherFirstName, teacherLastName] = teacher.split(" ");
    try {
      const [subjectResult, groupResult, teacherResult] = await Promise.all([
        await Subject.findOne({ name: subject }, { _id: 1 }).exec(),
        await Group.findOne({ name: group }, { _id: 1 }).exec(),
        await User.findOne(
          {
            $or: [
              {
                firstName: teacherFirstName,
                lastName: teacherLastName,
              },
            ],
          },
          { _id: 1 }
        ).exec(),
      ]);
      const subjectId = subjectResult?._id;
      const groupId = groupResult?._id;
      const teacherId = teacherResult?._id;
      const newEntry = {
        dayOfWeek,
        subject: subjectId,
        teacher: teacherId,
        startTime: convertExcelTime(startTime),
        endTime: convertExcelTime(endTime),
        room,
      };

      bulkOperations.push({
        updateOne: {
          filter: { group: groupId },
          update: { $push: { entries: newEntry } },
          upsert: true,
        },
      });
    } catch (error) {
      console.log("Error processing row:", error.message);
    }
  }
  if (bulkOperations.length > 0) {
    await TimeTable.deleteMany();
    await TimeTable.bulkWrite(bulkOperations);
    fs.unlinkSync(file);
    return res.json(
      new APIResponse(200, null, "Timetable uploaded successfully")
    );
  } else {
    fs.unlinkSync(file);
    res.status(400);
    throw new Error("No data found in the file");
  }
});

// @desc Get All Timetable
// @route POST /api/v1/calendar
// @access Private/Admin
const getAllTimeTables = asyncHandler(async (req, res, next): Promise<any> => {
  const { day } = req.query;
  const todayDate = dayjs().startOf("day").toDate();
  console.log("todayDate", todayDate);
  if (day) {
    const timeTables = await TimeTable.aggregate([
      {
        $unwind: "$entries",
      },
      {
        $match: {
          "entries.dayOfWeek": day,
        },
      },
      {
        $lookup: {
          from: "groups",
          localField: "group",
          foreignField: "_id",
          as: "group",
        },
      },
      { $unwind: "$group" },

      {
        $lookup: {
          from: "courses",
          localField: "group.course",
          foreignField: "_id",
          as: "group.course",
        },
      },

      { $unwind: "$group.course" },
      {
        $lookup: {
          from: "subjects",
          localField: "entries.subject",
          foreignField: "_id",
          as: "entries.subject",
        },
      },
      { $unwind: "$entries.subject" },

      {
        $lookup: {
          from: "users", // The collection name for teachers
          localField: "entries.teacher",
          foreignField: "_id",
          as: "entries.teacher",
        },
      },
      { $unwind: "$entries.teacher" }, // Unwind to get a single teacher object

      {
        $match: {
          "group.course.cohortStartDate": {
            $lte: todayDate,
          },
          "group.course.cohortEndDate": {
            $gte: todayDate,
          },
        },
      },

      {
        $lookup: {
          from: "coverclasses",
          let: { entryId: "$entries._id", todayDate },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$timetableEntry", "$$entryId"] },
                    { $eq: ["$date", "$$todayDate"] },
                  ],
                },
              },
            },
            {
              $lookup: {
                from: "users",
                localField: "coverTeacher",
                foreignField: "_id",
                as: "coverTeacher",
              },
            },
            { $unwind: "$coverTeacher" },
          ],
          as: "coverClass",
        },
      },

      {
        $project: {
          _id: 0,
          timetableEntryId: "$entries._id",
          group: "$group.name",
          subject: "$entries.subject.name",
          startTime: "$entries.startTime",
          endTime: "$entries.endTime",
          room: "$entries.room",
          teacher: {
            $cond: {
              if: {
                $gt: [{ $size: "$coverClass" }, 0],
              },
              then: {
                firstName: {
                  $arrayElemAt: ["$coverClass.coverTeacher.firstName", 0],
                },
                lastName: {
                  $arrayElemAt: ["$coverClass.coverTeacher.lastName", 0],
                },
              },
              else: {
                firstName: "$entries.teacher.firstName",
                lastName: "$entries.teacher.lastName",
              },
            },
          },
        },
      },
    ]);
    res.json(new APIResponse(200, timeTables));
  } else {
    const timeTables = await TimeTable.aggregate([
      // Unwind entries to allow joining with cover classes on individual entries
      { $unwind: "$entries" },

      // Join with CoverClass on specificDate and match entries
      {
        $lookup: {
          from: "coverclasses",
          let: { entryId: "$entries._id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$timetableEntry", "$$entryId"] },
                    { $eq: ["$date", todayDate] },
                  ],
                },
              },
            },
            {
              $lookup: {
                from: "users", // Assuming cover teacher data is in the "users" collection
                localField: "coverTeacher",
                foreignField: "_id",
                as: "coverTeacher",
              },
            },
            {
              $unwind: {
                path: "$coverTeacher",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $project: {
                date: 1,
                coverTeacher: { _id: 1, firstName: 1, lastName: 1 },
              },
            },
          ],
          as: "coverClass",
        },
      },
      { $unwind: { path: "$coverClass", preserveNullAndEmptyArrays: true } },

      // Lookup and join with Subject for entries
      {
        $lookup: {
          from: "subjects",
          localField: "entries.subject",
          foreignField: "_id",
          as: "entries.subject",
        },
      },
      { $unwind: "$entries.subject" },

      // Lookup and join with Teacher for entries
      {
        $lookup: {
          from: "users",
          localField: "entries.teacher",
          foreignField: "_id",
          as: "entries.teacher",
        },
      },
      { $unwind: "$entries.teacher" },

      // Lookup and join with Group
      {
        $lookup: {
          from: "groups",
          localField: "group",
          foreignField: "_id",
          as: "group",
        },
      },
      { $unwind: "$group" },

      // Lookup and join with Course in Group
      {
        $lookup: {
          from: "courses",
          localField: "group.course",
          foreignField: "_id",
          as: "group.course",
        },
      },
      { $unwind: "$group.course" },

      // Group back by timetable `_id` to reassemble entries array
      {
        $group: {
          _id: "$_id",
          group: {
            $first: {
              _id: "$group._id",
              name: "$group.name",
              course: {
                _id: "$group.course._id",
                cohortStartDate: "$group.course.cohortStartDate",
                cohortEndDate: "$group.course.cohortEndDate",
              },
            },
          },
          entries: {
            $push: {
              _id: "$entries._id",
              dayOfWeek: "$entries.dayOfWeek",
              startTime: "$entries.startTime",
              endTime: "$entries.endTime",
              subject: {
                _id: "$entries.subject._id",
                name: "$entries.subject.name",
                code: "$entries.subject.code",
              },
              teacher: {
                _id: "$entries.teacher._id",
                firstName: "$entries.teacher.firstName",
                lastName: "$entries.teacher.lastName",
              },
              coverClass: {
                $cond: {
                  if: {
                    $gt: [{ $size: "$coverClass" }, 0],
                  },
                  then: {
                    date: "$coverClass.date",
                    coverTeacher: {
                      _id: "$coverClass.coverTeacher._id",
                      firstName: "$coverClass.coverTeacher.firstName",
                      lastName: "$coverClass.coverTeacher.lastName",
                    },
                  },
                  else: null,
                },
              },
            },
          },
          createdAt: { $first: "$createdAt" },
          updatedAt: { $first: "$updatedAt" },
        },
      },
    ]);
    res.json(new APIResponse(200, timeTables));
  }
});

// @desc Get Teacher Timetable
// @route POST /api/v1/calendar/teacher
// @access Private
const getTeacherTimeTable = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { role, _id } = req.user;
    const todayDate = dayjs().startOf("day").toDate();

    if (role !== "teacher") {
      res.status(401);
      throw new Error("Not authorized");
    }

    const timeTable = await TimeTable.aggregate([
      { $unwind: "$entries" },

      { $match: { "entries.teacher": _id } },

      // Lookup the cover class for the timetable entry if it exists
      {
        $lookup: {
          from: "coverclasses",
          let: { entryId: "$entries._id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$timetableEntry", "$$entryId"] },
                    { $eq: ["$date", todayDate] },
                  ],
                },
              },
            },
            {
              $lookup: {
                from: "users", // Assuming the cover teacher data is in the "users" collection
                localField: "coverTeacher",
                foreignField: "_id",
                as: "coverTeacher",
              },
            },
            {
              $unwind: {
                path: "$coverTeacher",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $project: {
                date: 1,
                coverTeacher: { _id: 1, firstName: 1, lastName: 1 },
              },
            },
          ],
          as: "coverClass",
        },
      },
      { $unwind: { path: "$coverClass", preserveNullAndEmptyArrays: true } },

      {
        $lookup: {
          from: "groups",
          localField: "group",
          foreignField: "_id",
          as: "group",
        },
      },
      { $unwind: "$group" },

      {
        $lookup: {
          from: "courses",
          localField: "group.course",
          foreignField: "_id",
          as: "group.course",
        },
      },

      { $unwind: "$group.course" },
      {
        $lookup: {
          from: "subjects",
          localField: "entries.subject",
          foreignField: "_id",
          as: "entries.subject",
        },
      },
      { $unwind: "$entries.subject" },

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
          group: {
            $first: {
              _id: "$group._id",
              name: "$group.name",
              course: {
                _id: "$group.course._id",
                cohortStartDate: "$group.course.cohortStartDate",
                cohortEndDate: "$group.course.cohortEndDate",
              },
            },
          }, // Keep the group _id and name
          entries: {
            $push: {
              _id: "$entries._id",
              dayOfWeek: "$entries.dayOfWeek",
              startTime: "$entries.startTime",
              endTime: "$entries.endTime",
              subject: {
                _id: "$entries.subject._id",
                name: "$entries.subject.name",
                code: "$entries.subject.code",
              }, // Keep the subject _id and name
              teacher: {
                _id: "$entries.teacher._id",
                firstName: "$entries.teacher.firstName",
                lastName: "$entries.teacher.lastName",
              }, // Keep teacher _id and name
              coverClass: {
                $cond: {
                  if: {
                    $gt: [{ $size: "$coverClass" }, 0],
                  },
                  then: {
                    date: "$coverClass.date",
                    coverTeacher: {
                      _id: "$coverClass.coverTeacher._id",
                      firstName: "$coverClass.coverTeacher.firstName",
                      lastName: "$coverClass.coverTeacher.lastName",
                    },
                  },
                  else: null,
                },
              },
            },
          },
          createdAt: { $first: "$createdAt" },
          updatedAt: { $first: "$updatedAt" },
        },
      },
    ]);

    res.json(new APIResponse(200, timeTable));
  }
);

// @desc POST Cover Teacher Assignement
// @route POST /api/v1/calendar/coverteacher
// @access Private Admin
const assignCoverTeacher = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { timetableEntryId, coverTeacherId, date, startTime, endTime } =
      req.body;
    console.log("request body", req.body);

    // Finding the Timetable entry based on the timetable entry
    const timetableEntry = await TimeTable.findOne({
      "entries._id": timetableEntryId,
    });

    if (!timetableEntry) {
      res.status(400);
      throw new Error("Timetable entry not found");
    }

    const classEntry = timetableEntry?.entries?.find(
      (e) => e?._id?.toString() === timetableEntryId
    );

    const teacherId = classEntry?.teacher;
    const dayOfWeek = classEntry?.dayOfWeek;

    if (!teacherId) {
      res.status(400);
      throw new Error("Teacher not found for the specified class");
    }

    const classDate = dayjs(date).startOf("day").toDate();

    const conflictingClass = await TimeTable.findOne({
      entries: {
        $elemMatch: {
          teacher: coverTeacherId,
          dayOfWeek,
          startTime: {
            $lte: endTime,
          },
          endTime: {
            $gte: startTime,
          },
        },
      },
    });

    const conflictingCoverClass = await CoverClass.findOne({
      coverTeacher: coverTeacherId,
      date: classDate,
      startTime: {
        $lte: startTime,
      },
      endTime: {
        $gte: endTime,
      },
    });

    if (conflictingClass || conflictingCoverClass) {
      res.status(400);
      throw new Error(
        "Cover teacher  has conflicting class at the specified time"
      );
    }

    const existingCoverClass = await CoverClass.findOne({
      timetableEntry: timetableEntryId,
      date: classDate,
      startTime: startTime,
      endTime: endTime,
    });

    if (existingCoverClass) {
      existingCoverClass.coverTeacher = coverTeacherId;
      await existingCoverClass.save();
      res.json(
        new APIResponse(
          200,
          null,
          "Cover teacher updated for the specified class"
        )
      );
    } else {
      const coverClass = new CoverClass({
        timetableEntry: timetableEntryId,
        date: classDate,
        teacher: teacherId,
        coverTeacher: coverTeacherId,
        startTime: startTime,
        endTime: endTime,
      });
      await coverClass.save();
      res.json(
        new APIResponse(
          200,
          null,
          "Cover teacher assigned for the specific class"
        )
      );
    }
  }
);

export {
  assignCoverTeacher,
  getAllTimeTables,
  getTeacherTimeTable,
  uploadTimeTable,
};
