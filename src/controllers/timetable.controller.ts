import { asyncHandler } from "../utils/asyncHandler";
import fs from "fs";

import {
  TimeTable,
  TimeTableDocument,
  TimeTableEntries,
} from "../models/timeTable.model";
import { Subject } from "../models/subject.model";
import { Group } from "../models/group.model";
import { User } from "../models/user.model";
import { APIResponse } from "../utils/APIResponse";
import * as csv from "fast-csv";
import { ObjectId } from "mongoose";

const uploadTimeTable = asyncHandler(async (req, res, next) => {
  const files = req.files as { [fieldname: string]: Express.Multer.File[] };

  const file = files?.timetable?.[0]?.path;

  if (!file) {
    res.status(400);
    throw new Error("File not found");
  }

  const bulkOperations: any[] = [];

  fs.createReadStream(file)
    .pipe(csv.parse({ headers: true }))
    .on("data", async (row) => {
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

      try {
        const [ownerResult, subjectResult, groupResult, teacherResult] =
          await Promise.all([
            ownerType === "Group"
              ? Group.findOne({ name: owner }, { _id: 1 }).exec()
              : User.findOne(
                  { $or: [{ firstName: owner }, { lastName: owner }] },
                  { _id: 1 }
                ).exec(),
            Subject.findOne({ name: subject }, { _id: 1 }).exec(),
            Group.findOne({ name: group }, { _id: 1 }).exec(),
            User.findOne(
              { $or: [{ firstName: teacher }, { lastName: teacher }] },
              { _id: 1 }
            ).exec(),
          ]);

        const ownerId = ownerResult?._id || null;
        const subjectId = subjectResult?._id || null;
        const groupId = groupResult?._id || null;
        const teacherId = teacherResult?._id || null;

        const newEntry = {
          dayOfWeek,
          subject: subjectId,
          group: ownerType === "Group" ? groupId : undefined,
          teacher: ownerType === "User" ? teacherId : undefined,
          startTime,
          endTime,
        };

        const timeTable = await TimeTable.findOne({
          ownerType,
          owner: ownerId,
        });

        const entriesArray = timeTable?.entries ?? [];
        const entryExist = entriesArray.some((entry) => {
          return isSameEntry(newEntry, entry);
        });

        if (!entryExist) {
          bulkOperations.push({
            ownerType,
            owner: ownerId,
            newEntry,
          });
        }
      } catch (err) {
        console.error("Error processing row:", err.message);
      }
    })
    .on("end", async () => {
      try {
        if (bulkOperations.length > 0) {
          for (const { ownerType, owner, newEntry } of bulkOperations) {
            await TimeTable.findOneAndUpdate(
              { ownerType, owner },
              { $push: { entries: newEntry } },
              { upsert: true, new: true }
            );
          }
          res.json(new APIResponse(200, {}, "TimeTable uploaded successfully"));
        } else {
          res.status(400);
          throw new Error("Invalid data");
        }
      } catch (err) {
        console.error("Error processing row:", err.message);
        res.status(500);
        throw new Error("Failed to upload timetable");
      } finally {
        fs.unlinkSync(file);
      }
    })
    .on("error", (err) => {
      console.log("CSV processing error", err.message);
      fs.unlinkSync(file);
      res.status(500);
      throw new Error("Failed to upload timetable");
    });
});

function isSameEntry(entry1: any, entry2: any) {
  const isGroup = entry1.group.toString() === entry2.group.toString();
  const isTeacher = entry1.teacher.toString() === entry2.teacher.toString();
  const isSubject = entry1.subject.toString() === entry2.subject.toString();
  const isDayOfWeek =
    entry1.dayOfWeek.toString() === entry2.dayOfWeek.toString();
  const isStartTime =
    entry1.startTime.toString() === entry2.startTime.toString();
  const isEndTime = entry1.endTime.toString() === entry2.endTime.toString();

  return (
    isGroup && isTeacher && isSubject && isDayOfWeek && isStartTime && isEndTime
  );
}

export { uploadTimeTable };
