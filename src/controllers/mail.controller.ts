import { MailOptions } from "nodemailer/lib/sendmail-transport";
import { User } from "../models/user.model";
import { asyncHandler } from "../utils/asyncHandler";
// import transporter from "../utils/nodemailer";
import nodemailer from "nodemailer";
import { APIResponse } from "../utils/APIResponse";
import fs from "fs";
import { Mail } from "../models/mail.model";

const sendMail = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user._id, { email: 1 });
  const { subject, body, recipients } = req.body;

  const files = req.files as { [fieldname: string]: Express.Multer.File[] };
  const file = files?.attachment?.[0]?.path;

  const transporter = nodemailer.createTransport({
    host: "sandbox.smtp.mailtrap.io",
    port: 2525,
    secure: false,
    auth: {
      user: "53dc19768db21f",
      pass: "0647362af3f51b",
    },
  });

  const mailOptions = {
    from: user?.email,
    to: recipients?.length > 1 ? recipients?.join(",") : recipients?.[0],
    subject,
    html: body,
    attachments: [{ path: file }],
    tls: {
      rejectUnauthorized: false,
    },
  };
  console.log("mailOptions", mailOptions);

  transporter.sendMail(mailOptions, async (error, info) => {
    if (error) {
      if (file) fs.unlinkSync(file);
      console.log("error", error);
      res.status(500);
      throw new Error("Mail could not be sent");
    }
    res.json(new APIResponse(200, null, "Mail sent successfully"));
    if (file) fs.unlinkSync(file);
    // const mail = await Mail.create({
    //   from: user?.email,
    //   recipients: recipients,
    //   subject: subject,
    //   body: body,
    // });

    // if (mail) {
    //   res.json(new APIResponse(200, null, "Mail sent successfully"));
    //   if (file) fs.unlinkSync(file);
    // } else {
    //   res.status(500);
    //   throw new Error("Mail could not be sent");
    // }
  });
});

export { sendMail };
