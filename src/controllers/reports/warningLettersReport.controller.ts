import { WarningLetter } from "../../models/warningLetter.model";
import { APIResponse } from "../../utils/APIResponse";
import { asyncHandler } from "../../utils/asyncHandler";
import { generateWarningLetterPDF } from "../../utils/reports/warningLettersReport";

// @access Get Warning Letters Report
// @route GET /api/v1/reports/warningletter
// @access Private
const getWarningLetterReport = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { page, recordsPerPage, type } = req.query;
    const pageNum = Number(page) - 1 || 0;
    const recordsPerPageNum = Number(recordsPerPage) || 10;
    const reqBody: any = {};

    if (type && type.length) {
      reqBody.type = { $in: type };
    }

    const warningLetters = await WarningLetter.find(reqBody)
      .limit(recordsPerPageNum)
      .skip(pageNum * recordsPerPageNum)
      .populate({
        path: "student",
        model: "Student",
        select: "studentId firstName lastName courseName group",
        populate: [
          { path: "courseName", model: "Course", select: "name" },
          { path: "group", model: "Group", select: "name" },
        ],
      });

    const groupedData = warningLetters
      .filter((warningLetter) => warningLetter.student)
      .reduce((acc: any[], curr) => {
        const studentId = curr?.student?._id;

        let studentGroup = acc?.find(
          (item) => item?.student?._id === studentId
        );
        if (!studentGroup) {
          studentGroup = {
            student: curr.student,
            warningLetters: [],
          };
          acc.push(studentGroup);
        }
        studentGroup?.warningLetters?.push(curr.type);
        return acc;
      }, []);

    const response = {
      warningLetters: groupedData,
      filteredRecordsCount: groupedData.length,
      totalPages: Math.ceil(groupedData.length / recordsPerPageNum),
    };

    if (warningLetters) {
      res.json(new APIResponse(200, response));
    } else {
      res.status(400);
      throw new Error("No data found");
    }
  }
);

const downloadWarningLetterReportPdf = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { type } = req.query;
    const reqBody: any = {};

    if (type && type.length) {
      reqBody.type = { $in: type };
    }

    const warningLetters = await WarningLetter.find(reqBody).populate({
      path: "student",
      model: "Student",
      select: "studentId firstName lastName courseName group",
      populate: [
        { path: "courseName", model: "Course", select: "name" },
        { path: "group", model: "Group", select: "name" },
      ],
    });

    const groupedData = warningLetters
      .filter((warningLetter) => warningLetter.student)
      .reduce((acc: any[], curr) => {
        const studentId = curr.student._id;
        let studentGroup = acc.find((item) => item.student._id === studentId);
        if (!studentGroup) {
          studentGroup = {
            student: curr.student,
            warningLetters: [],
          };
          acc.push(studentGroup);
        }
        studentGroup.warningLetters.push(curr.type);
        return acc;
      }, []);

    if (groupedData.length > 0) {
      const pdfBytes = await generateWarningLetterPDF(groupedData);
      res.setHeader(
        "Content-Disposition",
        `attachment; filename=warning_letter_report.pdf`
      );
      res.send(Buffer.from(pdfBytes));
    } else {
      res.status(400);
      throw new Error("No data found to generate report");
    }
  }
);

export { downloadWarningLetterReportPdf, getWarningLetterReport };
