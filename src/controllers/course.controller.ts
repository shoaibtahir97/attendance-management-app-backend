import dayjs from "dayjs";
import { Course } from "../models/course.model";
import { Group } from "../models/group.model";
import { Student } from "../models/student.model";
import { TimeTable } from "../models/timeTable.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";

// @desc   Fetch all courses
// @route  GET /api/v1/courses
// @access Private
const getCourses = asyncHandler(async (req, res, next): Promise<any> => {
  const { name, intake, type, page, recordsPerPage } = req.query;
  const pageNum = Number(page) - 1 || 0;
  const recordsPerPageNum = Number(recordsPerPage) || 10;
  const queries = {
    ...(name && { name: { $regex: name, $options: "i" } }),
    ...(intake && { intake: { $gte: new Date(intake as string) } }),
    ...(type && { type }),
  };
  const queryObj: any = {};

  for (const [key, value] of Object.entries(queries)) {
    if (value) {
      queryObj[key] = value;
    }
  }

  const totalCourses = await Course.countDocuments();
  const filteredCourses = await Course.countDocuments(queryObj);
  const courses = await Course.find(queryObj)
    .limit(recordsPerPageNum)
    .skip(pageNum * recordsPerPageNum)
    .lean();

  const studentsCount = await Student.aggregate([
    {
      $group: { _id: "$courseName", studentCount: { $sum: 1 } },
    },
  ]);

  const studentCountMap = studentsCount?.reduce(
    (acc, item) => {
      acc[item?._id?.toString()] = item?.studentCount;
      return acc;
    },
    {} as Record<string, number>
  );

  const coursesWithStudentCount = courses?.map((course) => {
    return {
      _id: course._id,
      name: course.name,
      intake: course.intake,
      students: studentCountMap[course?._id?.toString()] || 0,
    };
  });

  const response = {
    courses: coursesWithStudentCount,
    totalRecordsCount: totalCourses,
    filteredRecordsCount: filteredCourses,
    totalPages: Math.ceil(totalCourses / recordsPerPageNum),
  };

  return res.json(new APIResponse(200, response));
});

// @desc   Create a course
// @route  POST /api/v1/courses
// @access Private/Admin
const createCourse = asyncHandler(async (req, res): Promise<any> => {
  const { name, intake, type, duration, semesters } = req.body;

  // Validate required fields
  if (!name || !intake || !type || duration == null) {
    res.status(400);
    throw new Error("All fields are required");
  }

  // Validate Semesters
  if (!Array.isArray(semesters) || semesters.length === 0) {
    res.status(400);
    throw new Error("At least one semester is required");
  }

  for (const semesterItem of semesters) {
    const { breaks, endDate, semester, startDate, year, modules } =
      semesterItem;

    if (!year || !semester || !startDate || !endDate) {
      res.status(400);
      throw new Error("All fields in semester are required");
    }

    if (!Array.isArray(modules) || modules.length === 0) {
      res.status(400);
      throw new Error("At least one module is required");
    }

    for (const module of modules) {
      const { name, credits, moduleLead } = module;
      if (!name || !credits || !moduleLead) {
        res.status(400);
        throw new Error("All fields in module are required");
      }
    }
  }

  // Check if the course already exists
  const isCourseExist = await Course.findOne({
    name: { $regex: new RegExp(`^${name.trim().toLowerCase()}$`, "i") },
    intake: new Date(intake),
  });

  if (isCourseExist) {
    res.status(400);
    throw new Error("Course already exists");
  }

  // Create the course
  const course = await Course.create({
    name: name,
    intake: new Date(intake),
    type,
    duration,
    semesters,
  });

  if (course) {
    return res
      .status(201)
      .json(new APIResponse(201, course, "Course created successfully"));
  } else {
    res.status(400);
    throw new Error("Invalid course data");
  }
});

// @desc   Fetch a single course
// @route  GET /api/v1/courses/:id
// @access Private
const getCourseById = asyncHandler(async (req, res, next): Promise<any> => {
  const course = await Course.findById(req.params.id);
  if (course) {
    return res.json(new APIResponse(200, course));
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// @desc Update a course
// @route PUT /api/v1/courses/:id
// @access Private/Admin
const updateCourse = asyncHandler(async (req, res, next): Promise<any> => {
  const updatedCourse = await Course.findByIdAndUpdate(
    req.params.id,
    req.body,
    { new: true }
  );

  if (updatedCourse) {
    return res.json(
      new APIResponse(200, updatedCourse, "Course updated successfully")
    );
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// @desc Get all Groups List
// @route GET /api/v1/groups/list
// @access Private
const getCoursesList = asyncHandler(async (req, res, next): Promise<any> => {
  const courses = await Course.find({}, { name: 1, intake: 1 });
  const response = courses.map((course) => {
    return {
      value: course?._id,
      label: `${course?.name} - ${dayjs(course.intake).format("MMM YYYY")}`,
    };
  });

  res.json(new APIResponse(200, response));
});

// @desc   Delete a course
// @route  POST /api/v1/courses/:id
// @access Private/Admin
const deleteCourse = asyncHandler(async (req, res, next): Promise<any> => {
  const deletedCourse = await Course.findByIdAndDelete(req.params.id);
  if (!deletedCourse) {
    res.status(400);
    throw new Error("Resource not found");
  }

  const groupsToDelete = await Group.find({ course: deletedCourse._id }).select(
    "_id"
  );
  const groupIds = groupsToDelete.map((group) => group._id);

  await Group.deleteMany({ _id: { $in: groupIds } });
  await Student.deleteMany({ courseName: deletedCourse._id });
  await TimeTable.deleteMany({ group: { $in: groupIds } });

  res.json(new APIResponse(200, null, "Course deleted successfully"));
});

export {
  createCourse,
  deleteCourse,
  getCourseById,
  getCourses,
  getCoursesList,
  updateCourse,
};
