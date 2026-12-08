import dayjs from "dayjs";
import fs from "fs";
import xlsx from "xlsx";
import { Group } from "../models/group.model";
import { Subject } from "../models/subject.model";
import { TimeTable, TimeTableDocument } from "../models/timeTable.model";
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
  const worksheet: any[] = xlsx.utils.sheet_to_json(sheet!);

  const requiredColumns = [
    "group",
    "dayOfWeek",
    "subject",
    "teacher",
    "startTime",
    "endTime",
    "room",
  ];

  const firstRow = worksheet[0];

  const missingColumns = requiredColumns.filter(
    (column) => !(column in firstRow)
  );

  if (missingColumns.length > 0) {
    fs.unlinkSync(file);
    res.status(400);
    throw new Error(`Missing required columns: ${missingColumns.join(", ")}`);
  }

  try {
    const bulkOperations: any[] = [];
    for (const [index, row] of worksheet.entries()) {
      const { group, dayOfWeek, subject, teacher, startTime, endTime, room } =
        row;

      if (
        [group, dayOfWeek, subject, teacher, startTime, endTime, room].some(
          (item: string) => item === undefined || item === null
        )
      ) {
        throw new Error(`All fields must be filled on row ${index + 2}`);
      }

      const formattedStartTime = convertExcelTime(startTime);
      const formattedEndTime = convertExcelTime(endTime);

      if (!formattedStartTime) {
        throw new Error(
          `Start time "${startTime}" is not valid on row ${index + 2} (expected HH:mm)`
        );
      }

      if (!formattedEndTime) {
        throw new Error(
          `End time "${endTime}" is not valid on row ${index + 2} (expected HH:mm)`
        );
      }

      if (formattedEndTime <= formattedStartTime) {
        throw new Error(
          `End time must be after start time on row ${index + 2}`
        );
      }

      if (group.includes(",")) {
        const [subjectResult, teacherResult] = await Promise.all([
          await Subject.findOne(
            {
              $or: [
                {
                  code: {
                    $regex: new RegExp(
                      `^${subject?.trim()?.toLowerCase()}$`,
                      "i"
                    ),
                  },
                },
                {
                  name: {
                    $regex: new RegExp(
                      `^${subject?.trim()?.toLowerCase()}$`,
                      "i"
                    ),
                  },
                },
              ],
            },
            { _id: 1 }
          ).exec(),
          await User.findOne(
            {
              $or: [
                {
                  firstName: {
                    $regex: new RegExp(
                      `^${teacher?.trim()?.toLowerCase()}$`,
                      "i"
                    ),
                  },
                },
                {
                  lastName: {
                    $regex: new RegExp(
                      `^${teacher?.trim()?.toLowerCase()}$`,
                      "i"
                    ),
                  },
                },
                {
                  $expr: {
                    $regexMatch: {
                      input: { $concat: ["$firstName", " ", "$lastName"] },
                      regex: new RegExp(
                        `^${teacher?.trim()?.toLowerCase()}$`,
                        "i"
                      ),
                    },
                  },
                },
              ],
            },
            { _id: 1 }
          ).exec(),
        ]);
        const subjectId = subjectResult?._id;
        const teacherId = teacherResult?._id;
        if (!subjectId) {
          throw new Error(
            `Subject code: ${subject} on row ${index + 2} does not exist`
          );
        }

        if (!teacherId) {
          throw new Error(
            `Teacher: ${teacher} on row ${index + 2} does not exist`
          );
        }

        group.split(",").forEach(async (grp: string) => {
          const groupResult = await Group.findOne(
            {
              name: {
                $regex: new RegExp(`^${grp?.trim()?.toLowerCase()}$`, "i"),
              },
            },
            { _id: 1 }
          )
            .populate({
              path: "course",
              model: "Course",
              select: "",
            })
            .exec();
          const groupId = groupResult?._id;
          if (!groupId) {
            throw new Error(`Group: ${grp} on row ${index + 2} does not exist`);
          }

          const newEntry = {
            dayOfWeek: dayOfWeek?.trim(),
            subject: subjectId,
            teacher: teacherId,
            startTime: formattedStartTime,
            endTime: formattedEndTime,
            room,
          };
          bulkOperations.push({
            updateOne: {
              filter: { group: groupId },
              update: { $push: { entries: newEntry } },
              upsert: true,
            },
          });
        });
      } else {
        const [subjectResult, groupResult, teacherResult] = await Promise.all([
          await Subject.findOne(
            {
              $or: [
                {
                  code: {
                    $regex: new RegExp(
                      `^${subject?.trim()?.toLowerCase()}$`,
                      "i"
                    ),
                  },
                },
                {
                  name: {
                    $regex: new RegExp(
                      `^${subject?.trim()?.toLowerCase()}$`,
                      "i"
                    ),
                  },
                },
              ],
            },
            { _id: 1 }
          ).exec(),
          await Group.findOne(
            {
              name: {
                $regex: new RegExp(`^${group?.trim()?.toLowerCase()}$`, "i"),
              },
            },
            { _id: 1 }
          ).exec(),
          await User.findOne(
            {
              $or: [
                {
                  firstName: {
                    $regex: new RegExp(
                      `^${teacher?.trim()?.toLowerCase()}$`,
                      "i"
                    ),
                  },
                },
                {
                  lastName: {
                    $regex: new RegExp(
                      `^${teacher?.trim()?.toLowerCase()}$`,
                      "i"
                    ),
                  },
                },
                {
                  $expr: {
                    $regexMatch: {
                      input: { $concat: ["$firstName", " ", "$lastName"] },
                      regex: new RegExp(
                        `^${teacher?.trim()?.toLowerCase()}$`,
                        "i"
                      ),
                    },
                  },
                },
              ],
            },
            { _id: 1 }
          ).exec(),
        ]);

        const subjectId = subjectResult?._id;
        const groupId = groupResult?._id;
        const teacherId = teacherResult?._id;

        if (!subjectId) {
          throw new Error(
            `Subject code: ${subject} on row ${index + 2} does not exist`
          );
        }
        if (groupId === undefined) {
          throw new Error(`Group: ${group} on row ${index + 2} does not exist`);
        }
        if (!teacherId) {
          throw new Error(
            `Teacher: ${teacher} on row ${index + 2} does not exist`
          );
        }

        const newEntry = {
          dayOfWeek: `${dayOfWeek?.trim().slice(0, 1).toUpperCase()}${dayOfWeek
            ?.trim()
            .slice(1)
            .toLowerCase()}`,
          subject: subjectId,
          teacher: teacherId,
          startTime: formattedStartTime,
          endTime: formattedEndTime,
          room,
        };
        bulkOperations.push({
          updateOne: {
            filter: { group: groupId },
            update: { $push: { entries: newEntry } },
            upsert: true,
          },
        });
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
  } catch (err) {
    fs.unlinkSync(file);
    res.status(400);
    throw new Error(err.message);
  }
});

// Picks the semester to show for a course on the given date.
// 1. A single-semester course always uses that semester.
// 2. The semester that contains today.
// 3. If today is outside every semester (e.g. before the intake starts or after it ends),
//    fall back to the nearest upcoming semester, or else the most recently ended one,
//    so the response never comes back with undefined dates.
const pickCurrentSemester = (
  semesters: any[] | undefined,
  today: Date
): any | undefined => {
  if (!semesters || semesters.length === 0) return undefined;
  if (semesters.length === 1) return semesters[0];

  const t = today.getTime();
  const start = (s: any) => new Date(s.startDate).getTime();
  const end = (s: any) => new Date(s.endDate).getTime();

  const containing = semesters.find((s) => t >= start(s) && t <= end(s));
  if (containing) return containing;

  const upcoming = semesters
    .filter((s) => start(s) > t)
    .sort((a, b) => start(a) - start(b));
  if (upcoming.length > 0) return upcoming[0];

  return [...semesters].sort((a, b) => end(b) - end(a))[0];
};

// @desc Get All Timetable
// @route GET /api/v1/calendar
// @access Private/Admin
const getAllTimeTables = asyncHandler(async (req, res, next): Promise<any> => {
  const { day } = req.query;
  const todayDate = dayjs().startOf("day").toDate();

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
          as: "groupInfo",
        },
      },
      { $unwind: "$groupInfo" },

      {
        $lookup: {
          from: "courses",
          localField: "groupInfo.course",
          foreignField: "_id",
          as: "groupInfo.course",
        },
      },

      { $unwind: "$groupInfo.course" },

      {
        $unwind: "$groupInfo.course.semesters",
      },
      {
        $match: {
          "groupInfo.course.semesters.startDate": { $gte: todayDate },
          "groupInfo.course.semesters.endDate": { $lte: todayDate },
        },
      },
      {
        $match: {
          $expr: {
            $in: ["$entries.subject", "$groupInfo.course.semesters.modules"],
          },
        },
      },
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
        $project: {
          _id: 0,
          timetableEntryId: "$entries._id",
          group: "$groupInfo.name",
          subject: "$entries.subject.name",
          startTime: "$entries.startTime",
          endTime: "$entries.endTime",
          room: "$entries.room",
          teacher: {
            firstName: "$entries.teacher.firstName",
            lastName: "$entries.teacher.lastName",
          },
        },
      },
    ]);
    res.json(new APIResponse(200, timeTables));
  } else {
    const timeTables: TimeTableDocument[] = await TimeTable.find({})
      .populate({ path: "entries.subject", select: "name", model: "Subject" })
      .populate({
        path: "entries.teacher",
        select: "firstName lastName",
        model: "User",
      })
      .populate({
        path: "group",
        select: "name ",
        model: "Group",
        populate: {
          path: "course",
          select: "name semesters -_id",
          model: "Course",
        },
      });

    const updatedData = timeTables.map((timetable: any) => {
      const currentSemester = pickCurrentSemester(
        timetable.group.course.semesters,
        todayDate
      );

      return {
        entries: timetable.entries,
        group: {
          name: timetable.group.name,
          _id: timetable.group._id,
          cohortStartDate: currentSemester?.startDate,
          cohortEndDate: currentSemester?.endDate,
          course: timetable.group.course.name,
        },
      };
    });

    res.json(new APIResponse(200, updatedData));
  }
});

// @desc Get Teacher Timetable
// @route POST /api/v1/calendar/teacher
// @access Private
const getTeacherTimeTable = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { role, _id } = req.user;

    if (role !== "teacher") {
      res.status(401);
      throw new Error("Not authorized");
    }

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

      {
        $lookup: {
          from: "courses",
          localField: "group.course",
          foreignField: "_id",
          as: "group.course",
        },
      },

      { $unwind: "$group.course" },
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

export { getAllTimeTables, getTeacherTimeTable, uploadTimeTable };
