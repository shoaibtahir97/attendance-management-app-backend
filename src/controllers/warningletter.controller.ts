import nodemailer from "nodemailer";
import { Student } from "../models/student.model";
import { WarningLetter } from "../models/warningLetter.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
import compile from "../utils/comileHandleBars";

const { MAIL_HOST, MAIL_PASSWORD, MAIL_USERNAME } = process.env;

// @desc   Issue Warning Letter
// @route  POST /api/v1/warningletter
// @access Private Admin
const issueWarningLetter = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { studentId, type } = req.body;

    const existingWarningLetter = await WarningLetter.find({
      student: studentId,
    });

    const issuedWarningLetters = existingWarningLetter.map(
      (letter) => letter.type
    );

    const warningLetterSequence: any[] = ["1st", "2nd", "3rd"];

    const currentTypeIndex = warningLetterSequence.indexOf(type);
    const previousType = warningLetterSequence[currentTypeIndex - 1];

    if (issuedWarningLetters.includes(type)) {
      res.status(400);
      throw new Error(`The student has already been issues ${type} letter`);
    }

    if (currentTypeIndex > 0 && !issuedWarningLetters.includes(previousType!)) {
      res.status(400);
      throw new Error(
        `Cannot issue ${type} warning letter before issuing ${previousType} warning letter`
      );
    }

    const warningLetter = new WarningLetter({ student: studentId, type });
    await warningLetter.save();

    const issueWarningLetterToStudent = await Student.findByIdAndUpdate(
      studentId,
      {
        $push: { numOfWarningLettersIssued: warningLetter._id },
      }
    );

    if (issueWarningLetterToStudent) {
      const transporter = nodemailer.createTransport({
        host: MAIL_HOST,
        port: 465,
        secure: true,
        auth: {
          user: MAIL_USERNAME,
          pass: MAIL_PASSWORD,
        },
      });

      const emailContent = await compile({
        templateName: `${type}WarningLetter`,
      });

      const mailOptions = {
        from: MAIL_USERNAME,
        to: issueWarningLetterToStudent?.email as string,
        html: emailContent,
        tls: {
          rejectUnauthorized: false,
        },
      };

      transporter.sendMail(mailOptions, (err, info) => {
        if (err) {
          res.status(500);
          throw new Error("Error sending email");
        }
        res.json(
          new APIResponse(
            200,
            null,
            `${type} warning letter sent successfully to ${issueWarningLetterToStudent.firstName} ${issueWarningLetterToStudent.lastName}`
          )
        );
      });
    }
  }
);

export { issueWarningLetter };
