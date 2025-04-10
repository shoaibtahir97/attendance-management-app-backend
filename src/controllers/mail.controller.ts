import { User } from "../models/user.model";
import { asyncHandler } from "../utils/asyncHandler";
// import transporter from "../utils/nodemailer";
import fs from "fs";
import nodemailer from "nodemailer";
import { Student } from "../models/student.model";
import { Template } from "../models/template.model";
import { APIResponse } from "../utils/APIResponse";
import { replaceTemplateVariables } from "./warningletter.controller";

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

const sendMailV2 = asyncHandler(async (req, res, next) => {
  const { templateId, recipientType, recipientIds } = req.body;

  if ([templateId, recipientType].some((query) => query === "")) {
    res.status(400);
    throw new Error("All fields are required");
  }

  if (recipientIds.length === 0) {
    res.status(400);
    throw new Error("All fields are required");
  }

  const template = await Template.findById(templateId);
  if (!template) {
    res.status(400);
    throw new Error("Template not found");
  }

  if (recipientType === "students") {
    for (const studentId of recipientIds) {
      const student = await Student.findById(studentId);
      if (!student) continue;

      const templateContent = replaceTemplateVariables(
        template.content,
        student
      );

      try {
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
          to: student.email,
          subject: template.name,
          html: templateContent,
          tls: {
            rejectUnauthorized: false,
          },
        };

        await transporter.sendMail(mailOptions);
      } catch (error) {
        console.error(`Error sending email to ${student.email}:`, error);
      }
    }
    res.json(
      new APIResponse(200, null, `${template.name} sent to selected students`)
    );
  }
  if (recipientType === "teachers") {
    for (const teacherId of recipientIds) {
      const teacher = await User.findById(teacherId);
      if (!teacher) continue;

      const templateContent = replaceTemplateVariables(
        template.content,
        teacher
      );

      try {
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
          to: teacher.email,
          subject: template.name,
          html: templateContent,
          tls: {
            rejectUnauthorized: false,
          },
        };

        await transporter.sendMail(mailOptions);
      } catch (error) {
        console.error(`Error sending email to ${teacher.email}:`, error);
      }
    }
    res.json(
      new APIResponse(200, null, `${template.name} sent to selected teachers`)
    );
  }
  if (recipientType === "courses") {
    for (const courseId of recipientIds) {
      const students = await Student.find({ courseName: courseId });

      if (students.length === 0) continue;

      for (const student of students) {
        const templateContent = replaceTemplateVariables(
          template.content,
          student
        );
        try {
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
            to: student.email,
            subject: template.name,
            html: templateContent,
            tls: {
              rejectUnauthorized: false,
            },
          };

          await transporter.sendMail(mailOptions);
        } catch (error) {
          console.error(`Error sending email to ${student.email}:`, error);
        }
      }
    }
    res.json(
      new APIResponse(
        200,
        null,
        `${template.name} sent to students of selected course`
      )
    );
  }
  if (recipientType === "groups") {
    for (const groupId of recipientIds) {
      const students = await Student.find({ group: groupId });

      if (students.length === 0) continue;

      for (const student of students) {
        const templateContent = replaceTemplateVariables(
          template.content,
          student
        );
        try {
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
            to: student.email,
            subject: template.name,
            html: templateContent,
            tls: {
              rejectUnauthorized: false,
            },
          };

          await transporter.sendMail(mailOptions);
        } catch (error) {
          console.error(`Error sending email to ${student.email}:`, error);
        }
      }
    }
    res.json(
      new APIResponse(
        200,
        null,
        `${template.name} sent to students of selected group`
      )
    );
  }
});

export { sendMail, sendMailV2 };
