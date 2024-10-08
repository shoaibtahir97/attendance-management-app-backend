import { file } from "pdfkit";
import { AdmissionForm } from "../@types/admissionForm";
import createEditablePDF from "../middlewares/admissionformPdf";
import { asyncHandler } from "../utils/asyncHandler";
import fs from "fs-extra";
import nodemailer from "nodemailer";
import { APIResponse } from "../utils/APIResponse";
import path from "path";

interface MulterFileProps {
  [fieldname: string]: Express.Multer.File[];
}

const submitAdmissionForm = asyncHandler(
  async (req, res, next): Promise<any> => {
    const formData: AdmissionForm = req.body;
    const uploadedDocuments = req.files as MulterFileProps;

    const pdfBytes = await createEditablePDF(formData);
    const pdfDir = path.join(__dirname, "../../public/temp");

    if (!fs.existsSync(pdfDir)) {
      fs.mkdirSync(pdfDir, { recursive: true });
    }

    const pdfPath = path.join(
      pdfDir,
      `admission_form_${formData.firstName}-${formData.lastName}.pdf`
    );

    // const pdfPath = path.join(
    //   __dirname,
    //   `../../public/temp/admission_form_${formData.firstName}-${formData.lastName}.pdf`
    // );
    // const pdfPath = `../../public/temp/admission_form_${formData.firstName}-${formData.lastName}.pdf`;
    fs.writeFileSync(pdfPath, pdfBytes);

    // res.setHeader(
    //   "Content-Disposition",
    //   `attachment; filename=admission_form_${formData.firstName}_${formData.lastName}.pdf`
    // );

    // // Send the PDF as a binary response
    // res.send(Buffer.from(pdfBytes));
    try {
      await sendEmailWithPdf(pdfPath, uploadedDocuments, formData.firstName);
      res.json(
        new APIResponse(200, null, "Admission form submitted successfully")
      );
      fs.unlinkSync(pdfPath);
      if (Array.isArray(uploadedDocuments)) {
        uploadedDocuments.forEach((docs) => {
          fs.unlinkSync(docs.path);
        });
      }
    } catch (error) {
      if (pdfPath) fs.unlinkSync(pdfPath);
      if (Array.isArray(uploadedDocuments)) {
        uploadedDocuments.forEach((docs) => {
          fs.unlinkSync(docs.path);
        });
      }
      console.log("error", error);
      res.status(500);
      throw new Error("Admission form submission failed");
    }
  }
);

const sendEmailWithPdf = async (
  pdfPath: string,
  uploadedDocuments: MulterFileProps,
  studentName: string
) => {
  let documents: { filename: string; path: string; contentType: string }[] = [];
  if (Array.isArray(uploadedDocuments)) {
    documents = uploadedDocuments.map((doc) => ({
      filename: doc?.filename,
      path: doc?.path,
      contentType: doc?.mimetype,
    }));
  }

  const transporter = nodemailer.createTransport({
    host: "mail.sclondon.org.uk",
    port: 465,
    secure: false,
    auth: {
      user: "mail@sclondon.org.uk",
      pass: "8Kifu*12$+iflGS",
    },
  });

  const mailOptions = {
    from: "mail@sclondon.org.uk",
    to: "admin@sclondon.ac.uk, admissions@sclondon.ac.uk, applications@sclondon.ac.uk, shoaibtahir97@gmail.com",

    subject: "New Admission Form Submission",
    text: "Please find the attached admission form PDF and documents",
    attachments: [
      {
        filename: `admission_form_${studentName}.pdf`,
        path: pdfPath,
        contentType: "application/pdf",
      },
      ...documents,
    ],
    tls: {
      rejectUnauthorized: false,
    },
  };

  return transporter.sendMail(
    mailOptions
    // , async (error, info) => {
    // if (error) {
    //   if (pdfPath) fs.unlinkSync(pdfPath);
    //   console.log("error", error);
    //   res.status(500);
    //   throw new Error("Mail could not be sent");
    // }
    // res.json(new APIResponse(200, null, "Mail sent successfully"));
    // if (file) fs.unlinkSync(file);
    // }
  );
};

export { submitAdmissionForm };
