import { User } from "../models/user.model";
import { asyncHandler } from "../utils/asyncHandler";
// import transporter from "../utils/nodemailer";
import fs from "fs";
import nodemailer from "nodemailer";
import { APIResponse } from "../utils/APIResponse";

const { MAIL_HOST, MAIL_PASSWORD, MAIL_USERNAME } = process.env;

const sendMail = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user._id, { email: 1 });
  const { subject, body, recipients } = req.body;

  const files = req.files as { [fieldname: string]: Express.Multer.File[] };
  const file = files?.attachment?.[0]?.path;
  const filename = files?.attachment?.[0]?.filename;

  const transporter = nodemailer.createTransport({
    host: MAIL_HOST,
    port: 465,
    secure: true,
    auth: {
      user: MAIL_USERNAME,
      pass: MAIL_PASSWORD,
    },
  });

  const mailOptions = {
    from: MAIL_USERNAME,
    to: recipients?.length > 1 ? recipients?.join(",") : recipients?.[0],
    subject,
    html: body,
    attachments: [{ path: file, filename }],
    tls: {
      rejectUnauthorized: false,
    },
  };

  transporter.sendMail(mailOptions, async (error, info) => {
    if (error) {
      if (file) fs.unlinkSync(file);
      console.log("error", error);
      res.status(500);
      throw new Error("Mail could not be sent");
    }
    res.json(new APIResponse(200, null, "Mail sent successfully"));
    if (file) fs.unlinkSync(file);
  });
});

export { sendMail };
