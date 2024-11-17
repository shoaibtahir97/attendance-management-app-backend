import fs from "fs-extra";
import path from "path";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

export const generateWarningLetterPDF = async (data: any[]): Promise<any> => {
  // Create a new PDF document
  const pdfDoc = await PDFDocument.create();
  let page = pdfDoc.addPage([595.28, 841.89]); // A4 size
  const { width, height } = page.getSize();
  // Set up fonts
  const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const headingFont = 18;
  const normalFont = 14;
  let yPosition = height - 50;

  const imagePath = path.join(
    __dirname,
    "../../../../public",
    "temp",
    "logo512.png"
  );

  const mainText = "Warning Letter Report";

  const textWidth = font.widthOfTextAtSize(mainText, headingFont);
  const textHeight = font.heightAtSize(headingFont);

  page.drawText(mainText, {
    x: 175,
    y: (height - textHeight) / 2,
    size: 24,
    font,
  });

  const headerLeftBytes = await fs.readFile(imagePath);

  const headerLeftImage = await pdfDoc.embedPng(headerLeftBytes);

  page.drawImage(headerLeftImage, {
    x: 480,
    y: height - 95,
    width: 80,
    height: 80,
  });

  const page2 = pdfDoc.addPage([595.28, 841.89]);
  const { height: height2, width: width2 } = page2.getSize();

  page2.drawImage(headerLeftImage, {
    x: 480,
    y: height - 95,
    width: 80,
    height: 80,
  });

  // Draw header row
  const headerHeight = height2 - 115;
  const rowHeight = 20;
  const columnWidths = [40, 60, 80, 120, 120, 150]; // Adjust column widths

  // Draw header row background
  page2.drawRectangle({
    x: 40,
    y: headerHeight - rowHeight,
    width: width2 - 80,
    height: rowHeight,
    color: rgb(0.9, 0.9, 0.9), // Light gray background for header
  });

  // Draw header text
  page2.drawText("Student Id", {
    x: 42,
    y: headerHeight - 15,
    font,
    size: normalFont,
  });
  page2.drawText("First Name", {
    x: 120,
    y: headerHeight - 15,
    font,
    size: normalFont,
  });

  page2.drawText("Last Name", {
    x: 190,
    y: headerHeight - 15,
    font,
    size: normalFont,
  });
  page2.drawText("Course", {
    x: 270,
    y: headerHeight - 15,
    font,
    size: normalFont,
  });
  page2.drawText("Group", {
    x: 420,
    y: headerHeight - 15,
    font,
    size: normalFont,
  });
  page2.drawText("Warning Letters", {
    x: 462,
    y: headerHeight - 15,
    font,
    size: normalFont,
  });

  // Draw table rows with data
  data?.forEach((item, index) => {
    const rowY = headerHeight - (index + 1) * rowHeight;

    // Draw row border
    page2.drawRectangle({
      x: 40,
      y: rowY,
      width: width2 - 80,
      height: rowHeight,
      borderWidth: 1,
      borderColor: rgb(0, 0, 0),
    });

    // Draw cell text
    page2.drawText(item.student.studentId, {
      x: 42,
      y: rowY - 15,
      size: normalFont,
      font,
    });
    page2.drawText(item.student.firstName, {
      x: 120,
      y: rowY - 15,
      size: normalFont,
      font,
    });
    page2.drawText(item.student.lastName, {
      x: 190,
      y: rowY - 15,
      size: normalFont,
      font,
    });
    page2.drawText(item.student.courseName.name, {
      x: 270,
      y: rowY - 15,
      size: normalFont,
      font,
    });
    page2.drawText(item.student.group.name, {
      x: 420,
      y: rowY - 15,
      size: normalFont,
      font,
    });
    page2.drawText(`${item.warningLetters.join(", ")}`, {
      x: 462,
      y: rowY - 15,
      size: normalFont,
      font,
    });
  });

  // Draw outer border for the entire table
  const totalRows = data?.length || 0;
  page2.drawRectangle({
    x: 40,
    y: headerHeight - (totalRows + 1) * rowHeight,
    width: width2 - 80,
    height: (totalRows + 1) * rowHeight,
    borderWidth: 2,
    borderColor: rgb(0, 0, 0),
  });

  yPosition -= 30;

  // Add data
  // data.forEach((student) => {
  //   const studentInfo = `Student: ${student.student.firstName} ${student.student.lastName} (ID: ${student.student.studentId})`;
  //   const courseInfo = `Course: ${student.student.courseName.name}`;
  //   const groupInfo = `Group: ${student.student.group.name}`;
  //   const warningInfo = `Warning Letters: ${student.warningLetters.join(", ")}`;

  //   // Write student details
  //   [studentInfo, courseInfo, groupInfo, warningInfo].forEach((line) => {
  //     page.drawText(line, {
  //       x: 50,
  //       y: yPosition,
  //       size: 12,
  //       font,
  //     });
  //     yPosition -= 20;

  //     // Add a new page if needed
  //     if (yPosition < 50) {
  //       page = pdfDoc.addPage([595, 842]); // Create a new page
  //       yPosition = height - 50;
  //     }
  //   });

  //   // Add spacing between students
  //   yPosition -= 10;
  // });

  // Finalize the PDF and send it as a response
  const pdfBytes = await pdfDoc.save();

  return pdfBytes;
};
