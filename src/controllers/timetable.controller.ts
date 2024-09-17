import { asyncHandler } from "../utils/asyncHandler";
import fs from "fs";
import { TimeTable } from "../models/timeTable.model";
import { Subject } from "../models/subject.model";
import { Group } from "../models/group.model";
import { User } from "../models/user.model";
import { APIResponse } from "../utils/APIResponse";
import * as csv from "fast-csv";

// @desc Upload Timetable
// @route POST /api/v1/calendar/upload
// @access Private/Admin
const uploadTimeTable = asyncHandler(async (req, res, next) => {
  const files = req.files as { [fieldname: string]: Express.Multer.File[] };

  const file = files?.timetable?.[0]?.path;

  if (!file) {
    res.status(400);
    throw new Error("File not found");
  }

  const bulkOperations: any[] = [];
  const rows: any[] = [];

  try {
    await new Promise<void>((resolve, reject) => {
      fs.createReadStream(file)
        .pipe(csv.parse({ headers: true }))
        .on("data", (row) => {
          rows.push(row);
        })
        .on("end", () => {
          resolve();
        })
        .on("error", (err) => {
          reject(err);
        });
    });

    for (const row of rows) {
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

      const ownerParts = owner.split(" ");
      const firstName = ownerParts[0]; // Always take the first part as first name
      const lastName = ownerParts.length > 1 ? ownerParts[1] : "";

      const [ownerResult, subjectResult, groupResult, teacherResult] =
        await Promise.all([
          ownerType === "Group"
            ? await Group.findOne({ name: owner }, { _id: 1 }).exec()
            : await User.findOne(
                {
                  $or: [{ firstName }, { lastName }],
                },
                { _id: 1 }
              ).exec(),
          await Subject.findOne({ name: subject }, { _id: 1 }).exec(),
          await Group.findOne({ name: group }, { _id: 1 }).exec(),
          await User.findOne(
            { $or: [{ firstName }, { lastName }] },
            { _id: 1 }
          ).exec(),
        ]);
      console.log("teacherResult", teacherResult);
      const ownerId = ownerResult?._id || null;
      const subjectId = subjectResult?._id || null;
      const groupId = groupResult?._id || null;
      const teacherId = teacherResult?._id || null;

      const newEntry = {
        dayOfWeek,
        subject: subjectId,
        group: groupId,
        teacher: teacherId,
        startTime,
        endTime,
      };

      bulkOperations.push({
        updateOne: {
          filter: { ownerType, owner: ownerId },
          update: { $push: { entries: newEntry } },
          upsert: true,
        },
      });
    }

    if (bulkOperations.length > 0) {
      const owners = bulkOperations.map((op) => ({
        ownerType: op.updateOne.filter.ownerType,
        owner: op.updateOne.filter.owner,
      }));

      await TimeTable.deleteMany({
        $or: owners,
      });

      await TimeTable.bulkWrite(bulkOperations);

      res.json(
        new APIResponse(
          200,
          null,
          "Timetable uploaded and replaced successfully"
        )
      );
    } else {
      res.status(400);
      throw new Error("No valid data to process");
    }
  } catch (err) {
    console.error("Error during processing:", err.message);
    res.status(500);
    throw new Error("Failed to upload timetable");
  } finally {
    if (file) fs.unlinkSync(file); // Clean up file after processing
  }

  //   try {
  //     const ownerParts = owner.split(" ");
  //     const firstName = ownerParts[0];
  //     const lastName = ownerParts.length > 1 ? ownerParts[1] : "";

  //     const ownerResult: any =
  //       ownerType == "Group"
  //         ? await Group.findOne({ name: owner }, { _id: 1 }).exec()
  //         : await User.findOne(
  //             { $or: [{ firstName, lastName }] },
  //             { _id: 1 }
  //           ).exec();
  //     const ownerId = ownerResult ? ownerResult?._id : null;

  //     // Ensure that the subject is correctly fetched and extract its _id
  //     const subjectResult: any = await Subject.findOne(
  //       { name: subject },
  //       { _id: 1 }
  //     ).exec();
  //     const subjectId = subjectResult ? subjectResult._id : null;

  //     // Ensure group and teacher are correctly fetched
  //     const groupResult = await Group.findOne(
  //       { name: group },
  //       { _id: 1 }
  //     ).exec();
  //     const groupId = groupResult ? groupResult._id : null;

  //     const teacherResult = await User.findOne(
  //       { $or: [{ firstName: teacher }, { lastName: teacher }] },
  //       { _id: 1 }
  //     ).exec();
  //     const teacherId = teacherResult ? teacherResult._id : null;

  //     const newEntry = {
  //       dayOfWeek,
  //       subject: subjectId,
  //       group: ownerType === "Group" ? groupId : undefined,
  //       teacher: ownerType === "User" ? teacherId : undefined,
  //       startTime,
  //       endTime,
  //     };

  //     bulkOperations.push({
  //       updateOne: {
  //         filter: { ownerType, owner: ownerId },
  //         update: { $push: { entries: newEntry } },
  //         upsert: true,
  //       },
  //     });
  //   } catch (err) {
  //     console.error("Error processing row:", err.message);
  //   }
  // })
  // .on("end", async () => {
  //   console.log("bulkOperations", bulkOperations);
  //   try {
  //     if (bulkOperations.length > 0) {
  //       // Clear the existing timetable entries for the owner
  //       const owners = bulkOperations.map((op) => ({
  //         ownerType: op.updateOne.filter.ownerType,
  //         owner: op.updateOne.filter.owner,
  //       }));

  //       await TimeTable.deleteMany({ $or: owners });

  //       await TimeTable.bulkWrite(bulkOperations);

  //       res.json(
  //         new APIResponse(
  //           200,
  //           null,
  //           "Timetable uploaded and replaced successfully"
  //         )
  //       );
  //     } else {
  //       res.status(400);
  //       throw new Error("Invalid data");
  //     }
  //   } catch (err) {
  //     console.error("Error processing row:", err.message);
  //     res.status(500);
  //     throw new Error("Failed to upload timetable");
  //   } finally {
  //     fs.unlinkSync(file);
  //   }
  // });
  // .on("error", (err) => {
  //   console.log("CSV processing error", err.message);
  //   fs.unlinkSync(file);
  //   res.status(500);
  //   throw new Error("Failed to upload timetable");
  // });
});

const getAllTimeTables = asyncHandler(async (req, res, next): Promise<any> => {
  const timeTables = await TimeTable.find({})
    .populate({ path: "entries.subject", select: "name", model: "Subject" })
    .populate({ path: "entries.group", select: "name", model: "Group" })
    .populate({
      path: "entries.teacher",
      select: "firstName lastName",
      model: "User",
    });
  res.json(new APIResponse(200, timeTables));
});

const getTeacherTimeTable = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { role, _id } = req.user;

    if (role !== "teacher") {
      res.status(401);
      throw new Error("Not authorized");
    }

    const timeTable = await TimeTable.find({
      ownerType: "User",
      owner: _id,
    })
      .populate("subject", "name")
      .populate("group", "name")
      .populate("teacher", "firstName lastName");
    res.json(new APIResponse(200, timeTable));
  }
);

export { uploadTimeTable, getAllTimeTables, getTeacherTimeTable };
