import dayjs from "dayjs";
import { Course } from "../models/course.model";
import { Group } from "../models/group.model";
import { Student } from "../models/student.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";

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

  console.log("queryObj", queryObj);

  const totalGroups = await Group.countDocuments();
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
  const groups = await Group.find({}, { name: 1 });

  const response = groups.map((group) => ({
    value: group?._id,
    label: group?.name,
  }));

  res.json(new APIResponse(200, response));
});

// @desc Delete Groups
// @route DELETE /api/v1/groups/list
// @access Private
// const deleteGroup = asyncHandler(async (req, res, next): Promise<any> => {
//   const groupIds = req.body.groupIds;

//   if (groupIds.length === 0) {
//     res.status(404);
//     throw new Error("Group IDs not found");
//   }

//   const groupIds = await Group.

// });

export {
  createGroup,
  getGroupById,
  getGroups,
  getGroupsList,
  toggleGroupStatus,
  updateGroup,
};
