import { APIError } from "../utils/APIError";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
import { uploadOnCloudinary } from "../utils/cloudinary";
import { User } from "../models/user.model";

interface IRegisterUser extends Request {}

const registerUser = asyncHandler(async (req, res, next): Promise<any> => {
  // Check for image
  // Upload image to cloudinary
  // Create user object - Create entry in DB
  // Check for user creation
  // Return response

  // GET user details from frontend
  const { firstName, lastName, email, password, isAdmin } = req.body;

  // Validation for empty fields
  if (
    [firstName, lastName, email, password].some((field) => field?.trim() === "")
  ) {
    return new APIError(400, "All fields are required");
  }

  // Check if user already exists - email
  const isUserExist = await User.findOne({ email });
  if (isUserExist) return new APIError(409, "User already exist");

  // const files = req.files as { [fieldname: string]: Express.Multer.File[] };
  // const avatarLocalPath = files?.avatar?.[0]?.path;

  // if (!avatarLocalPath) return new APIError(400, "Avatar file is required");

  // const avatarImageUrl = await uploadOnCloudinary(avatarLocalPath);

  // if (!avatarImageUrl) return new APIError(400, "Avatar file is required");

  const user = await User.create({
    firstName,
    lastName,
    password,
    email,
    isAdmin,
    avatar: avatarImageUrl,
  });

  const createdUser = await User.findById(user._id).select(
    "-password -refreshToken"
  );

  res
    .send(201)
    .json(
      new APIResponse(
        200,
        createdUser,
        `${createdUser?.isAdmin ? "Admin" : "Teacher"} created successfully`
      )
    );
});

export { registerUser };
