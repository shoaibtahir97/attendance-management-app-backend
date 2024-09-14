import { User } from "../models/user.model";
import { asyncHandler } from "../utils/asyncHandler";

const sendMail = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user._id, { email: 1 });
  console.log("user", user);

  //   const mailOptions = {
  //     from: "yourusername@email.com",
  //     to: "yourfriend@email.com",
  //     subject: "Sending Email using Node.js",
  //     text: "That was easy!",
  //   };
});

export { sendMail };
