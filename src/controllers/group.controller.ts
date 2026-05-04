import dayjs from "dayjs";
import mongoose from "mongoose";
import { Semester } from "../@types/course";
import { Course } from "../models/course.model";
import { Group } from "../models/group.model";
import { Student } from "../models/student.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";

const resolveMergeEligibility = async (groupAId: string, groupBId: string) => {
  const [groupA, groupB] = await Promise.all([
    Group.findById(groupAId).populate("course"),
    Group.findById(groupBId).populate("course"),
  ]);

  if (!groupA || !groupB) {
    const error = new Error("Resource not found");
    (error as any).statusCode = 404;
    throw error;
  }

  if (groupA.isArchived === true || groupB.isArchived === true) {
    const error = new Error("Archived groups cannot be merged");
    (error as any).statusCode = 400;
    throw error;
  }

  const courseA = groupA.course as any;
  const courseB = groupB.course as any;

  if (courseA?._id?.toString() !== courseB?._id?.toString()) {
    const error = new Error("Groups must belong to the same course and intake");
    (error as any).statusCode = 400;
    throw error;
  }

  const today = new Date();
  const activeSemester = courseA?.semesters?.find((semester: Semester) => {
    const startDate = new Date(semester.startDate);
    const endDate = new Date(semester.endDate);
    return startDate <= today && today <= endDate;
  });

  if (activeSemester) {
    return {
      eligible: false,
      reason: `Semester ${activeSemester.semester}, Year ${activeSemester.year} is currently active (ends ${dayjs(activeSemester.endDate).format("YYYY-MM-DD")})`,
      course: courseA,
      groupA,
      groupB,
    };
  }

  return { eligible: true, course: courseA, groupA, groupB };
};

// @desc Create a Group
// @route POST /api/v1/groups
// @access Private/Admin
const createGroup = asyncHandler(async (req, res): Promise<any> => {
  const { name, course } = req.body;

  if (name === "") {
    res.status(400);
    throw new Error("Group name is required");
  }

  const reqBody = {
    name: name.toString().toUpperCase(),
    course,
  };

  const isGroupExist = await Group.findOne({
    name: {
      $regex: new RegExp(`^${name?.trim()?.toLowerCase()}$`, "i"),
    },
  });

  if (isGroupExist) {
    res.status(400);
    throw new Error("Group already exists");
  }

  const group = await Group.create(reqBody);

  if (group) {
    return res.json(new APIResponse(201, group, `Group created successfully`));
  } else {
    res.status(400);
    throw new Error("Invalid data");
  }
});

// @desc Get all Groups
// @route GET /api/v1/groups
// @access Private/Admin
const getGroups = asyncHandler(async (req, res, next): Promise<any> => {
  const { page, recordsPerPage, name, id, course } = req.query;
  const pageNum = Number(page) - 1 || 0;
  const recordsPerPageNum = Number(recordsPerPage) || 10;
  let queryObj: any = {};
  const queries = { name, _id: id, course };

  for (const [key, value] of Object.entries(queries)) {
    if (value) {
      if (key === "name") {
        queryObj = {
          $or: [
            { name: { $regex: name, $options: "i" } },
            { code: { $regex: name, $options: "i" } },
          ],
        };
      } else {
        queryObj[key] = value;
      }
    }
  }

  if (!(req.query.includeArchived === "true" && req.user?.role === "admin")) {
    queryObj.isArchived = { $ne: true };
  }

  const totalGroupsQuery =
    req.query.includeArchived === "true" && req.user?.role === "admin"
      ? {}
      : { isArchived: { $ne: true } };
  const totalGroups = await Group.countDocuments(totalGroupsQuery);
  const filteredGroups = await Group.countDocuments(queryObj);
  const groups = await Group.find(queryObj)
    .limit(recordsPerPageNum)
    .skip(pageNum * recordsPerPageNum);

  const groupsWithCourse = await Promise.all(
    groups.map(async (group) => {
      const course = await Course.findById(group?.course, {
        name: 1,
        intake: 1,
      }).exec();
      const students = await Student.collection.countDocuments({
        group: group._id,
      });
      return {
        _id: group._id,
        name: group.name,
        students,
        course: `${course?.name} - ${dayjs(course?.intake).format("MMM YYYY")}`,
      };
    })
  );

  const response = {
    totalGroups,
    filteredGroups,
    groups: groupsWithCourse,
  };

  return res.json(new APIResponse(200, response));
});

// @desc Get group by Id
// @route GET /api/v1/groups/:id
// @access Private/Admin
const getGroupById = asyncHandler(async (req, res, next): Promise<any> => {
  const group = await Group.findById(req.params.id);
  if (group) {
    res.json(new APIResponse(200, group));
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// @desc Update a single group
// @route PUT /api/v1/groups/:id
// @access Private/Admin
const updateGroup = asyncHandler(async (req, res, next): Promise<any> => {
  const { name, course } = req.body;

  const reqBody = {
    name: name.toString().toUpperCase(),
    course,
  };

  // const isGroupExist = await Group.findOne({ name: reqBody.name });

  // if (isGroupExist) {
  //   res.status(400);
  //   throw new Error("Group with similar name already exists");
  // }

  const updatedGroup = await Group.findByIdAndUpdate(req.params.id, reqBody, {
    new: true,
  });

  if (updatedGroup) {
    return res.json(
      new APIResponse(200, updatedGroup, "Group updated successfully")
    );
  } else {
    res.status(400);
    throw new Error("Invalid data");
  }
});

// @desc Toggle Group Status
// @route PATCH /api/v1/groups/:id
// @access Private/Admin
const toggleGroupStatus = asyncHandler(async (req, res, next): Promise<any> => {
  const { isActive } = req.body;

  const group = await Group.findOneAndUpdate(
    { _id: req.params.id },
    { isActive },
    {
      new: true,
    }
  );
  if (group) {
    return res.json(
      new APIResponse(
        200,
        group,
        `${group?.isActive ? "Activated" : "Deactivated"} group successfully`
      )
    );
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// @desc Get all Groups List
// @route GET /api/v1/groups/list
// @access Private
const getGroupsList = asyncHandler(async (req, res, next): Promise<any> => {
  const groups = await Group.find({ isArchived: { $ne: true } }, { name: 1 });

  const response = groups.map((group) => ({
    value: group?._id,
    label: group?.name,
  }));

  res.json(new APIResponse(200, response));
});

// @desc Get merge eligibility
// @route GET /api/v1/groups/:id/merge-eligibility
// @access Private/Admin
const getMergeEligibility = asyncHandler(async (req, res): Promise<any> => {
  const groupAId = req.params.id;
  const groupBId = req.query.withGroupId as string;

  if (!groupAId || !groupBId) {
    res.status(400);
    throw new Error("Both group IDs are required");
  }

  try {
    const { eligible, reason } = await resolveMergeEligibility(groupAId, groupBId);
    return res.json(new APIResponse(200, { eligible, reason }));
  } catch (error: any) {
    res.status(error.statusCode || 400);
    throw new Error(error.message);
  }
});

// @desc Merge two groups
// @route POST /api/v1/groups/merge
// @access Private/Admin
const mergeGroups = asyncHandler(async (req, res): Promise<any> => {
  const { groupAId, groupBId, newGroupName } = req.body;

  if (!groupAId || !groupBId || !newGroupName) {
    res.status(400);
    throw new Error("groupAId, groupBId and newGroupName are required");
  }

  if (groupAId === groupBId) {
    res.status(400);
    throw new Error("Cannot merge the same group");
  }

  let eligibility;
  try {
    eligibility = await resolveMergeEligibility(groupAId, groupBId);
  } catch (error: any) {
    res.status(error.statusCode || 400);
    throw new Error(error.message);
  }

  if (!eligibility.eligible) {
    res.status(400);
    throw new Error(eligibility.reason);
  }

  const existingGroup = await Group.findOne({
    name: {
      $regex: new RegExp(`^${newGroupName?.trim()?.toLowerCase()}$`, "i"),
    },
  });

  if (existingGroup) {
    res.status(409);
    throw new Error("Group already exists");
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const now = new Date();
    const [newGroup] = await Group.create(
      [
        {
          name: newGroupName.toString().toUpperCase(),
          course: eligibility.course._id,
          isMerged: true,
          mergedFrom: [groupAId, groupBId],
          timeTable: null,
          mergedAt: now,
        },
      ],
      { session }
    );

    if (!newGroup) {
      throw new Error("Failed to create merged group");
    }

    await Group.updateMany(
      { _id: { $in: [groupAId, groupBId] } },
      {
        $set: {
          isArchived: true,
          mergedInto: newGroup._id,
          mergedAt: now,
        },
      },
      { session }
    );

    const studentsResult = await Student.updateMany(
      { group: { $in: [groupAId, groupBId] } },
      { $set: { group: newGroup._id } },
      { session }
    );

    const repeatingResult = await Student.updateMany(
      {
        "repeatingSubjects.group": { $in: [groupAId, groupBId] },
        "repeatingSubjects.hasPassed": false,
      },
      { $set: { "repeatingSubjects.$[elem].group": newGroup._id } },
      {
        arrayFilters: [
          {
            "elem.group": { $in: [groupAId, groupBId] },
            "elem.hasPassed": false,
          },
        ],
        session,
      }
    );

    await session.commitTransaction();

    return res.status(201).json(
      new APIResponse(201, {
        newGroupId: newGroup._id,
        newGroupName: newGroup.name,
        studentsReassigned: studentsResult.modifiedCount,
        repeatingSubjectsUpdated: repeatingResult.modifiedCount,
        archivedGroups: [groupAId, groupBId],
      })
    );
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
});

export {
  createGroup,
  getGroupById,
  getGroups,
  getGroupsList,
  getMergeEligibility,
  mergeGroups,
  toggleGroupStatus,
  updateGroup,
};
