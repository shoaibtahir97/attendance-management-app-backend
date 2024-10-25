import { Notice } from "../models/notice.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";

// @desc   Fetch all notice
// @route  GET /api/v1/notices
// @access Private
const getAllNotices = asyncHandler(async (req, res, next): Promise<any> => {
  const notices = await Notice.find();
  res.json(new APIResponse(200, notices));
});

// @desc Create Notice
// @route POST /api/v1/notices
// @access Private Admin
const createNotice = asyncHandler(async (req, res, next): Promise<any> => {
  const { title, description, date, isActive } = req.body;

  if ([title, date, isActive].some((field) => field === undefined)) {
    res.status(400);
    throw new Error("All fields are required");
  }

  const notice = await Notice.create({
    title,
    description,
    date,
    isActive,
  });

  if (notice) {
    res.json(new APIResponse(200, null, "Notice created successfully"));
  }
});

// @desc Update Notice
// @route PUT /api/v1/notices/:id
// @access Private Admin
const updateNotice = asyncHandler(async (req, res, next): Promise<any> => {
  const { title, description, date, isActive } = req.body;
  if ([title, date, isActive].some((field) => field === undefined)) {
    res.status(400);
    throw new Error("All fields are required");
  }

  const updatedNotice = await Notice.findByIdAndUpdate(
    req.params.id,
    {
      title,
      description,
      date,
      isActive,
    },
    { new: true }
  );

  if (updatedNotice) {
    return res.json(new APIResponse(200, null, "Notice updated successfully"));
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// const updateNotice = asyncHandler(async (req, res, next): Promise<any> => {});

export { getAllNotices, createNotice, updateNotice };
