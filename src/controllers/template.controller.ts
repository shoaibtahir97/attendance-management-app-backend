import { Template } from "../models/template.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";

// @desc Create Template
// @route POST /api/v1/templates
// @access Private/Admin
const createTemplate = asyncHandler(async (req, res, next): Promise<any> => {
  const { name, content, variables } = req.body;
  const { _id } = req.user;
  if ([name, content].some((item) => item === "")) {
    res.status(400);
    throw new Error("All fields are required");
  }

  const existingTemplate = await Template.findOne({ name });

  if (existingTemplate) {
    res.status(400);
    throw new Error("Template already exists");
  }
  const newTemplate = await Template.create({
    name,
    content,
    variables,
    createdBy: _id,
  });
  if (newTemplate) {
    return res.json(
      new APIResponse(200, null, "Template created successfully")
    );
  } else {
  }
});

// @desc Update Template
// @route PUT /api/v1/templates
// @access Private/Admin
const updateTemplate = asyncHandler(async (req, res, next) => {
  const { name, content, variables } = req.body;
  const { _id } = req.user;

  if ([name, content].some((item) => item === "")) {
    res.status(400);
    throw new Error("All fields must be filled");
  }
  const updatedTemplate = await Template.findByIdAndUpdate(
    req.params.id,
    {
      name,
      content,
      variables,
      createdBy: _id,
    },
    { new: true }
  );
  if (updatedTemplate) {
    res.json(new APIResponse(200, null, "Template updated successfully"));
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// @desc Get Templates
// @route GET /api/v1/templates
// @access Private
const getTemplates = asyncHandler(async (req, res, next) => {
  const { page, rowsPerPage, name } = req.query;
  const pageNum = Number(page) - 1 || 0;
  const recordsPerPageNum = Number(rowsPerPage) || 10;
  const query: any = {};
  if (name) {
    query.name = { $regex: name, $options: "i" };
  }

  const templates = await Template.find(query)
    .limit(recordsPerPageNum)
    .skip(pageNum * recordsPerPageNum)
    .populate({ path: "createdBy", select: "email", model: "User" });

  if (templates) {
    res.json(new APIResponse(200, templates));
  } else {
    res.status(404);
    throw new Error("No templates found");
  }
});

export { createTemplate, getTemplates, updateTemplate };
