import nodemailer from "nodemailer";
import { Student } from "../models/student.model";
import { Template } from "../models/template.model";
import { WarningLetter } from "../models/warningLetter.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";

const { MAIL_HOST, MAIL_PASSWORD, MAIL_USERNAME } = process.env;

// @desc   Issue Warning Letter
// @route  POST /api/v1/warningletter
// @access Private Admin
// const issueWarningLetter = asyncHandler(
//   async (req, res, next): Promise<any> => {
//     const { studentId, type } = req.body;

//     const existingWarningLetter = await WarningLetter.find({
//       student: studentId,
//     });

//     const issuedWarningLetters = existingWarningLetter.map(
//       (letter) => letter.type
//     );

//     const warningLetterSequence: any[] = ["1st", "2nd", "3rd"];

//     const currentTypeIndex = warningLetterSequence.indexOf(type);
//     const previousType = warningLetterSequence[currentTypeIndex - 1];

//     if (issuedWarningLetters.includes(type)) {
//       res.status(400);
//       throw new Error(`The student has already been issues ${type} letter`);
//     }

//     if (currentTypeIndex > 0 && !issuedWarningLetters.includes(previousType!)) {
//       res.status(400);
//       throw new Error(
//         `Cannot issue ${type} warning letter before issuing ${previousType} warning letter`
//       );
//     }

//     const warningLetter = new WarningLetter({ student: studentId, type });
//     await warningLetter.save();

//     const issueWarningLetterToStudent = await Student.findByIdAndUpdate(
//       studentId,
//       {
//         $push: { numOfWarningLettersIssued: warningLetter._id },
//       }
//     );

//     if (issueWarningLetterToStudent) {
//       const transporter = nodemailer.createTransport({
//         host: MAIL_HOST,
//         port: 465,
//         secure: true,
//         auth: {
//           user: MAIL_USERNAME,
//           pass: MAIL_PASSWORD,
//         },
//       });

//       const emailContent = await compile({
//         templateName: `${type}WarningLetter`,
//       });

//       const mailOptions = {
//         from: MAIL_USERNAME,
//         to: issueWarningLetterToStudent?.email as string,
//         html: emailContent,
//         tls: {
//           rejectUnauthorized: false,
//         },
//       };

//       transporter.sendMail(mailOptions, (err, info) => {
//         if (err) {
//           res.status(500);
//           throw new Error("Error sending email");
//         }
//         res.json(
//           new APIResponse(
//             200,
//             null,
//             `${type} warning letter sent successfully to ${issueWarningLetterToStudent.firstName} ${issueWarningLetterToStudent.lastName}`
//           )
//         );
//       });
//     }
//   }
// );
const issueWarningLetters = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { studentIds, warningLetterType, templateId } = req.body;

    if (!studentIds || studentIds.length === 0) {
      res.status(400);
      throw new Error("Student not found");
    }

    if (!warningLetterType) {
      res.status(400);
      throw new Error("Warning letter type not found");
    }

    if (!templateId) {
      res.status(400);
      throw new Error("Template not found");
    }

    const template = await Template.findById(templateId);
    if (!template) {
      res.status(400);
      throw new Error("Template not found");
    }

    const warningLetterSequence = ["1st", "2nd", "3rd"];
    const currentTypeIndex = warningLetterSequence.indexOf(warningLetterType);

    let processedStudents: string[] = [];

    for (const studentId of studentIds) {
      const student = await Student.findById(studentId);
      if (!student) continue; // Skip if student not found

      const warningLetterContent = replaceTemplateVariables(
        template.content,
        student
      );

      const existingWarningLetters = await WarningLetter.find({
        student: student._id,
      });

      const issuedWarningLetters = existingWarningLetters.map(
        (letter) => letter.type
      );

      const previousType: any = warningLetterSequence[currentTypeIndex - 1]!;

      if (issuedWarningLetters.includes(warningLetterType)) {
        continue; // Skip if this warning letter is already issued
      }

      if (
        currentTypeIndex > 0 &&
        !issuedWarningLetters.includes(previousType!)
      ) {
        continue;
      }

      // Create and save the warning letter
      const warningLetter = new WarningLetter({
        student: student._id,
        type: warningLetterType,
      });

      await warningLetter.save();

      // Update student record
      await Student.findByIdAndUpdate(student._id, {
        $push: { numOfWarningLettersIssued: warningLetter._id },
      });

      processedStudents.push(`${student.firstName} ${student.lastName}`);

      // Send email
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
          subject: `Warning Letter - ${warningLetterType}`,
          html: warningLetterContent,
          tls: {
            rejectUnauthorized: false,
          },
        };

        await transporter.sendMail(mailOptions);
      } catch (error) {
        console.error(`Error sending email to ${student.email}:`, error);
        // Continue processing other students even if email fails
      }
    }

    if (processedStudents.length === 0) {
      res.status(400);
      throw new Error(
        `No students were eligible for ${warningLetterType} warning letter.`
      );
    }

    res.json(
      new APIResponse(
        200,
        null,
        `Warning letters sent successfully to: ${processedStudents.join(", ")}`
      )
    );
  }
);

export const replaceTemplateVariables = (content: string, student: any) => {
  let replacedContent = content;
  const variables = content.match(/\[(.*?)\]/g) || [];

  variables.forEach((variable) => {
    const fieldName = variable.replace(/\[|\]/g, "");
    if (student[fieldName]) {
      replacedContent = replacedContent.replace(
        new RegExp(`\\[${fieldName}\\]`, "g"),
        student[fieldName]
      );
    } else {
      replacedContent = replacedContent.replace(
        new RegExp(`\\[${fieldName}\\]`, "g"),
        "N/A"
      );
    }
  });
  return replacedContent;
};

export { issueWarningLetters };
