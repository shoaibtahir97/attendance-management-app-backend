import { Student } from "../models/student.model";
import { Template } from "../models/template.model";
import { User } from "../models/user.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";

// @desc Create Template
// @route POST /api/v1/templates
// @access Private/Admin
const createTemplate = asyncHandler(async (req, res, next): Promise<any> => {
  const { name, content, isActive, createdFor } = req.body;
  const { _id } = req.user;
  if ([name, content, createdFor].some((item) => item === "")) {
    res.status(400);
    throw new Error("All fields are required");
  }

  const existingTemplate = await Template.findOne({ name: { $regex: name } });

  if (existingTemplate) {
    res.status(400);
    throw new Error("Template already exists");
  }

  const newTemplate = await Template.create({
    name,
    content,
    isActive,
    createdFor,
    createdBy: _id,
  });
  if (!newTemplate) {
    res.status(400);
    throw new Error("Template not created");
  }
  return res.json(new APIResponse(200, null, "Template created successfully"));
});

// @desc Update Template
// @route PUT /api/v1/templates
// @access Private/Admin
const updateTemplate = asyncHandler(async (req, res, next) => {
  const { name, content, isActive, createdFor } = req.body;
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
      isActive,
      createdFor,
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
  const { page, rowsPerPage, name, isActive, createdFor } = req.query;
  const pageNum = Number(page) - 1 || 0;
  const recordsPerPageNum = Number(rowsPerPage) || 10;
  const query: any = {
    isActive,
  };

  if (name) {
    query.name = { $regex: name, $options: "i" };
  }

  const filteredTemplatesCount = await Template.countDocuments(query);

  const templates = await Template.find(query)
    .limit(recordsPerPageNum)
    .skip(pageNum * recordsPerPageNum)
    .populate({
      path: "createdBy",
      select: "firstName lastName",
      model: "User",
    });

  if (templates) {
    res.json(new APIResponse(200, { templates, filteredTemplatesCount }));
  } else {
    res.status(404);
    throw new Error("No templates found");
  }
});

// @desc   Fetch a single template
// @route  GET /api/v1/templates/:id
// @access Private/Admin
const getTemplateById = asyncHandler(async (req, res, next): Promise<any> => {
  const template = await Template.findById(req.params.id);

  if (template) {
    return res.json(new APIResponse(200, template));
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// @desc Delete Template
// @route DELETE api/v1/templates/:id
// @access Private/Admin
const deleteTemplate = asyncHandler(async (req, res, next): Promise<any> => {
  const templateId = req.params.id;

  const deletedTemplate = await Template.findByIdAndDelete(templateId);

  if (deletedTemplate) {
    res.json(new APIResponse(200, null, "Template deleted successfully"));
  } else {
    res.status(404);
    throw new Error("Resource not found");
  }
});

// @desc Get Template Variable
// @route GET api/v1/templates/variables
// @access Private/Admin
const getModelVariables = asyncHandler(async (req, res, next): Promise<any> => {
  const { model } = req.query;
  if (!model) {
    res.status(404);
    throw new Error("Model not found");
  }

  let variables: (string | undefined)[] = [];
  if (model === "student") {
    const studentFields = Object.keys(Student.schema.paths);
    const [
      firstName,
      lastName,
      studentId,
      DOB,
      gender,
      phone,
      email,
      group,
      courseName,
      year,
      nationality,
      numOfWarningLettersIssued,
      ,
      isActive,
      _id,
      createdAt,
      ,
      ,
    ] = studentFields;

    variables = [
      firstName,
      lastName,
      studentId,
      DOB,
      gender,
      phone,
      email,
      group,
      courseName,
      year,
      nationality,
      numOfWarningLettersIssued,
      isActive,
      createdAt,
    ];
  } else {
    const teacherFields = Object.keys(User.schema.paths);
    const [
      firstName,
      lastName,
      email,
      ,
      phone,
      gender,
      ,
      subjects,
      isActive,
      ,
      ,
      ,
      ,
      createdAt,
      ,
      ,
    ] = teacherFields;

    variables = [
      firstName,
      lastName,
      email,
      phone,
      gender,
      subjects,
      isActive,
      createdAt,
    ];
  }

  res.json(new APIResponse(200, variables));
});

// @desc Get Template List
// @route GET api/v1/templates/list
// @access Private/Admin
const getTemplateList = asyncHandler(async (req, res, next): Promise<any> => {
  const templates = await Template.find({ isActive: true }, { name: 1 });

  const response = templates.map((template) => ({
    value: template?._id,
    label: template?.name,
  }));

  res.json(new APIResponse(200, response));
});

export {
  createTemplate,
  deleteTemplate,
  getModelVariables,
  getTemplateById,
  getTemplateList,
  getTemplates,
  updateTemplate,
};
