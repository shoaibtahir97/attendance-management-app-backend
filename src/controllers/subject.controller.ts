import { Subject } from "../models/subject.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";

const createSubject = asyncHandler(async (req, res, next) => {
  const { name, code, description } = req.body;

  if ([name, code].some((field) => field?.trim() === undefined)) {
    res.status(400);
    throw new Error("All fields are required");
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

export { createSubject };
