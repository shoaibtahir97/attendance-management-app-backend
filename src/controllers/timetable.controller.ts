import { asyncHandler } from "../utils/asyncHandler";
import fs from "fs";

import { TimeTable } from "../models/timeTable.model";
import { Subject } from "../models/subject.model";
import { Group } from "../models/group.model";
import { User } from "../models/user.model";
import { APIResponse } from "../utils/APIResponse";
// import csv from "csv-parser";
import * as csv from "fast-csv";

const uploadTimeTable = asyncHandler(async (req, res, next) => {
  const files = req.files as { [fieldname: string]: Express.Multer.File[] };

  const file = files?.timetable?.[0]?.path;

  if (!file) {
    res.status(400);
    throw new Error("File not found");
  }

  fs.createReadStream(file)
    .pipe(csv.parse({ headers: true }))
    .on("end", async () => {})
    .on("data", async (row) => {
      // abc
      console.log("row", row);
      const {
        ownerType,
        owner,
        dayOfWeek,
        subject,
        group,
        teacher,
        startTime,
        endTime,
      } = row;

      console.log("owner", ownerType);

      const ownerResult: any =
        ownerType == "Group"
          ? await Group.findOne({ name: owner }, { _id: 1 }).exec()
          : await User.findOne(
              { $or: [{ firstName: owner, lastName: owner }] },
              { _id: 1 }
            ).exec();
      console.log("ownerResult", ownerResult, ownerType === "Group");
      const ownerId = ownerResult ? ownerResult?._id : null;

      // Ensure that the subject is correctly fetched and extract its _id
      const subjectResult: any = await Subject.findOne(
        { name: subject },
        { _id: 1 }
      ).exec();
      const subjectId = subjectResult ? subjectResult._id : null;

      // Ensure group and teacher are correctly fetched
      const groupResult = await Group.findOne(
        { name: group },
        { _id: 1 }
      ).exec();
      const groupId = groupResult ? groupResult._id : null;

      const teacherResult = await User.findOne(
        { $or: [{ firstName: teacher }, { lastName: teacher }] },
        { _id: 1 }
      ).exec();
      const teacherId = teacherResult ? teacherResult._id : null;
      console.log("ownerId", ownerId);

      const newEntry = {
        dayOfWeek,
        subject: subjectId,
        group: ownerType == "Teacher" ? groupId : undefined,
        teacher: ownerType === "Group" ? teacherId : undefined,
        startTime,
        endTime,
      };

      const timeTable = await TimeTable.findOne({
        ownerType,
        owner: ownerId,
      });

      const entriesArray = timeTable?.entries ?? [];

      const entryExists = entriesArray.some((entry) =>
        isSameEntry(newEntry, entry)
      );

      let updatedTimeTable: any = {};
      if (entryExists) {
        // no-op
      } else {
        updatedTimeTable = await TimeTable.findOneAndUpdate(
          {
            ownerType,
            owner: ownerId,
          },
          { $push: { entries: newEntry } },
          { upsert: true, new: true }
        );
      }

      //  fs.unlinkSync(file);

      if (updatedTimeTable) {
        res.json(
          new APIResponse(
            200,
            updatedTimeTable,
            "TimeTable uploaded successfully"
          )
        );
      } else {
        res.status(400);
        throw new Error("Invalid data");
      }
    });
});

function isSameEntry(entry1: any, entry2: any) {
  let isGroup = false;
  let isTeacher = false;

  console.log("entry1", { entry1 }, "entry2", { entry2 });
  if (entry1.group) {
    isGroup = entry1.group?.toString() == entry2.group?.toString(); // Compare groups
  } else if (entry1.teacher) {
    isTeacher = entry1.teacher?.toString() == entry2.teacher?.toString(); // Compare teachers
  }

  let isSameDay = entry1.dayOfWeek === entry2.dayOfWeek;
  let isSubject = entry1.subject?.toString() == entry2.subject?.toString();
  let isStartTime = entry1.startTime === entry2.startTime;
  let isEndTime = entry1.endTime === entry2.endTime;

  console.log(
    "isSameDay",
    isSameDay,
    "isSubject",
    isSubject,
    "isStartTime",
    isStartTime,
    "isEndTime",
    isEndTime,
    "isGroup",
    isGroup,
    "isTeacher",
    isTeacher
  );
  let isSame =
    isSameDay &&
    isSubject &&
    isStartTime &&
    isEndTime &&
    (isGroup || isTeacher);

  return isSame;
}
export { uploadTimeTable };
