import { asyncHandler } from "../utils/asyncHandler";
import fs from "fs";

import { TimeTable } from "../models/timeTable.model";
import { Subject } from "../models/subject.model";
import { Group } from "../models/group.model";
import { User } from "../models/user.model";
import { APIResponse } from "../utils/APIResponse";
// import csv from "csv-parser";
import csv from "fast-csv";

const uploadTimeTable = asyncHandler(async (req, res, next) => {
  const files = req.files as { [fieldname: string]: Express.Multer.File[] };

  const file = files?.timetable?.[0]?.path;

  if (!file) {
    res.status(400);
    throw new Error("File not found");
  }

  fs.createReadStream(file)
    .pipe(csv.parse({ headers: true }))
    .on("data", async (row) => {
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
          ? await Group.find({ name: owner }, { _id: 1 }).exec()
          : await User.find(
              { $or: [{ firstName: owner, lastName: owner }] },
              { _id: 1 }
            ).exec();
      console.log("ownerResult", ownerResult, ownerType === "Group");
      const ownerId = ownerResult ? ownerResult?._id : null;

      // Ensure that the subject is correctly fetched and extract its _id
      const subjectResult: any = await Subject.find(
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
        group: ownerType == "Group" ? groupId : undefined,
        teacher: ownerType === "Teacher" ? teacherId : undefined,
        startTime,
        endTime,
      };

      const timeTable = await TimeTable.findOneAndUpdate(
        {
          ownerType,
          owner: ownerId,
        },
        { $push: { entries: newEntry } },
        { upsert: true, new: true }
      );

      fs.unlinkSync(file);

      if (timeTable) {
        res.json(
          new APIResponse(200, timeTable, "TimeTable uploaded successfully")
        );
      } else {
        res.status(400);
        throw new Error("Invalid data");
      }
    });
});

export { uploadTimeTable };
