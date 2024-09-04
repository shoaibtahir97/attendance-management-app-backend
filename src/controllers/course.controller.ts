import { Course } from "../models/course.model";
import { Group } from "../models/group.model";
import { asyncHandler } from "../utils/asyncHandler";

const createCourse = asyncHandler(async (req, res, next) => {
  const {
    courseName,
    courseCode,
    moduleLead,
    subjects,
    groups,
    cohortStartDate,
  } = req.body;

  if (
    [courseName, courseCode, moduleLead, cohortStartDate].some(
      (field) => field.trim() === ""
    )
  ) {
    res.status(400);
    throw new Error("All fields are required");
  }

  if (subjects.length === 0 || groups.length === 0) {
    res.status(400);
    throw new Error("Atleast one group and subject is required");
  }

  const isCourseExist = await Course.findOne({ courseName, courseCode });

  if (isCourseExist) {
    res.status(400);
    throw new Error("Course already exists");
  }

  const course = await Course.create({
    courseName,
    courseCode,
    moduleLead,
    cohortStartDate,
    subjects,
    groups,
  });

  if (course) {
    
  }
});

export { createCourse };
