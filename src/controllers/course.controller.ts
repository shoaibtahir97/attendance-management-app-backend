import { format } from "date-fns";
import { Course } from "../models/course.model";
import { Group } from "../models/group.model";
import { Student } from "../models/student.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";

// @desc   Fetch all courses
// @route  GET /api/v1/courses
// @access Private
const getCourses = asyncHandler(async (req, res, next): Promise<any> => {
  const { name, id, page, recordsPerPage } = req.query;
  const pageNum = Number(page) - 1 || 0;
  const recordsPerPageNum = Number(recordsPerPage) || 10;
  const queries = { name, id };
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
      ...course,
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
const createCourse = asyncHandler(async (req, res, next) => {
  let { name, code, cohortStartDate, cohortEndDate, modules } = req.body;

  // Validate required fields
  if (
    [name, code, cohortStartDate, cohortEndDate].some(
      (field) => field?.trim() === undefined
    )
  ) {
    res.status(400);
    throw new Error("All fields are required");
  }

  // Validate modules
  if (modules.length === 0) {
    res.status(400);
    throw new Error("Module is required");
  }

  // Normalize cohortStartDate to store only the date part
  const normalizedCohortStartDate = new Date(cohortStartDate)
    .toISOString()
    .split("T")[0];
  const normalizedCohortEndDate = new Date(cohortEndDate)
    .toISOString()
    .split("T")[0];

  // Check if the course already exists
  const isCourseExist = await Course.findOne({
    $and: [
      {
        name: {
          $regex: new RegExp(`^${name?.trim()?.toLowerCase()}$`, "i"),
        },
      },
      {
        cohortStartDate: {
          $gte: new Date(normalizedCohortStartDate!), // Start of the day
          $lt: new Date(
            new Date(normalizedCohortStartDate!).setDate(
              new Date(normalizedCohortStartDate!).getDate() + 1
            )
          ), // End of the day
        },
      },
    ],
  });

  if (isCourseExist) {
    res.status(400);
    throw new Error("Course already exists");
  }

  // Create the course
  const course = await Course.create({
    name: name?.toLowerCase(),
    code,
    cohortStartDate: new Date(normalizedCohortStartDate!), // Save only the date part
    cohortEndDate: new Date(normalizedCohortEndDate!), // Save only the date part
    modules,
  });

  if (course) {
    res.json(new APIResponse(200, course, "Course created successfully"));
  } else {
    res.status(400);
    throw new Error("Invalid data");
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
  const courses = await Course.find({}, { name: 1, cohortStartDate: 1 });

  const response = courses.map((course) => {
    const cohortStartDate = course?.cohortStartDate
      ? new Date(course.cohortStartDate)
      : null;
    const formattedDate = cohortStartDate
      ? format(cohortStartDate, "MMM yy")
      : "N/A"; // Fallback to "N/A" if date is invalid

    return {
      value: course?._id,
      label: `${course?.name} - ${formattedDate}`,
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

  await Group.deleteMany({ course: deletedCourse._id });
  await Student.deleteMany({ courseName: deletedCourse._id });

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
