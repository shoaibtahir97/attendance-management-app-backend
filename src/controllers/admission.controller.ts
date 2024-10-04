import { asyncHandler } from "../utils/asyncHandler";

const submitAdmissionForm = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { name, email, phone, message } = req.body;
  }
);

export { submitAdmissionForm };
