import { Template } from "../models/template.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";

// @desc Create Template
// @route GET /api/v1/templates
// @access Private/Admin
const createTemplate = asyncHandler(async (req, res, next): Promise<any> => {
  const { name, content, variables } = req.body;
  const { createdBy } = req.user;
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
    createdBy,
  });
  if (newTemplate) {
    return res.json(
      new APIResponse(200, null, "Template created successfully")
    );
  } else {
  }
});

const updateTemplate = asyncHandler(async (req, res, next) => {
  const { name, content, variables } = req.body;
  const { createdBy } = req.user;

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

const getTemplates = asyncHandler(async (req, res, next) => {
  //     const {page, rowsPerPage, } = req.query;
  //   const templates = await Template.find();
});

export { createTemplate, getTemplates, updateTemplate };
