import { request } from "http";
import { Subject } from "../models/subject.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
import { rmSync } from "fs";

// @desc Create Subject
// @route POST /api/v1/subjects
// @access Private/Admin
const createSubject = asyncHandler(async (req, res, next): Promise<any> => {
  const { name, code, description } = req.body;

  if ([name, code].some((field) => field?.trim() === undefined)) {
    res.status(400);
    throw new Error("All fields are required");
  }

  const isSubjectExist = await Subject.findOne({ name, code });

  if (isSubjectExist) {
    res.status(400);
    throw new Error("Subject already exists");
  }

  const subject = await Subject.create({
    name,
    code,
    description,
  });

  if (subject) {
    res.json(new APIResponse(200, subject, "Subject created successfully"));
  } else {
    res.status(400);
    throw new Error("Invalid data");
  }
});

// @desc Get all Subjects
// @route GET /api/v1/subjects
// @access Private
const getSubjects = asyncHandler(async (req, res, next): Promise<any> => {
  const { page, recordsPerPage, name, code } = req.query;
  const pageNum = Number(page) - 1 || 0;
  const recordsPerPageNum = Number(recordsPerPage) || 10;
  const queryObj: any = {};
  const queries = { name, code };

  for (const [key, value] of Object.entries(queries)) {
    if (value) {
      queryObj[key] = value;
    }
  }

  const totalSubjects = await Subject.countDocuments();
  const filteredSubjects = await Subject.countDocuments(queryObj);
  const subjects = await Subject.find(queryObj)
    .limit(recordsPerPageNum)
    .skip(pageNum * recordsPerPageNum);

  const response = {
    totalSubjects,
    filteredSubjects,
    subjects,
  };

  return res.json(new APIResponse(200, response));
});

// @desc Update a subject
// @route PUT /api/v1/subjects/:id
// @access Private/Admin
const updateSubject = asyncHandler(async (req, res, next): Promise<any> => {
  const updatedSubject = await Subject.findByIdAndUpdate(
    req.params.id,
    req.body,
    { new: true }
  );

  if (updatedSubject) {
    return res.json(
      new APIResponse(200, updatedSubject, "Subject updated successfully")
    );
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// @desc   Fetch a single student
// @route  GET /api/v1/students/:id
// @access Private
const getSubjectById = asyncHandler(async (req, res, next): Promise<any> => {
  const subject = await Subject.findById(req.params.id);
  if (subject) {
    return res.json(new APIResponse(200, subject));
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// @desc Get all Subjects List
// @route GET /api/v1/subjects/list
// @access Private
const getSubjectsList = asyncHandler(async (req, res, next): Promise<any> => {
  const subjects = await Subject.find({}, { name: 1 });

  const response = subjects.map((subject) => ({
    value: subject?._id,
    label: subject?.name,
  }));

  res.json(new APIResponse(200, response));
});

export {
  createSubject,
  getSubjects,
  getSubjectsList,
  getSubjectById,
  updateSubject,
};
