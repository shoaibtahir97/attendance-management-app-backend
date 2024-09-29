import { Attendance } from "../models/attendance.model";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
import puppeteer from "puppeteer";
import hbs from "handlebars";
import path from "path";
import fs from "fs-extra";
import moment from "moment";
import { report } from "process";

const compile = async (templateName: string, data: any) => {
  const filePath = path.join(
    process.cwd(),
    "src",
    "templates",
    `${templateName}.hbs`
  );
  const html = await fs.readFile(filePath, "utf8");

  return hbs.compile(html)(data);
};

hbs.registerHelper("dateFormat", (value, format) =>
  moment(value).format(format)
);

// @desc Get Group Attendance Report
// @route GET /api/v1/reports/attendance/group
// @access Private
const getStudentAttendanceReport = asyncHandler(async (req, res) => {
  const { studentId } = req.query;

  const attendanceRecord = await Attendance.aggregate([
    {
      $unwind: "$records",
    },
    {
      $match: { "$records.studentId": studentId },
    },
    {
      $group: {
        _id: "$subject",
        totalClasses: { $sum: 1 },
        attendedClasses: {
          $sum: {
            $cond: [{ $eq: ["$records.status", "present"] }, 1, 0],
          },
        },
      },
    },
    {
      $lookup: {
        from: "subjects",
        localField: "_id",
        foreignField: "_id",
        as: "subjectInfo",
      },
    },
    {
      $project: {
        subjectName: { $arrayElemAt: ["$subjectInfo.name", 0] },
        totalClasses: 1,
        attendedClasses: 1,
        attendancePercentage: {
          $multiply: [{ $divide: ["$attendedClasses", "$totalClasses"] }, 100],
        },
      },
    },
  ]);

  // const studentAttendanceMap: any = {};

  // attendanceRecord?.forEach((record) => {
  //   const totalClasses = attendanceRecord.length;
  //   record.records.forEach((student: any) => {
  //     const studentId = student?.studentId?.studentId;
  //     const name = `${student?.studentId?.firstName} ${student?.studentId?.lastName}`;

  //     if (!studentAttendanceMap[studentId]) {
  //       studentAttendanceMap[studentId] = {
  //         ...studentAttendanceMap[studentId],
  //         studentId,
  //         name,
  //         totalClasses,
  //         classesAttended: 0,
  //       };
  //     }

  //     if (student.status === "present") {
  //       studentAttendanceMap[studentId].classesAttended += 1;
  //     }
  //   });
  // });

  // const reportData = Object.values(studentAttendanceMap).map(
  //   (student: any) => ({
  //     studentId: student.studentId,
  //     name: student.name,
  //     totalClasses: student.totalClasses,
  //     classesAttended: student.classesAttended,
  //     attendancePercentage:
  //       (student.classesAttended / student.totalClasses) * 100,
  //   })
  // );

  res.json(new APIResponse(200, attendanceRecord));
});

// @desc Download Group Attendance Report
// @route GET /api/v1/reports/attendance/group/download
// @access Private
const downloadStudentAttendanceReportPdf = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { group, subject, startDate, endDate, status, studentId } = req.query;
    const reqBody: any = {};

    if (!startDate || !endDate) {
      res.status(400);
      throw new Error("Please provide start and end date");
    }

    reqBody.date = {
      $gte: new Date(startDate as string).toISOString(),
      $lte: new Date(endDate as string).toISOString(),
    };

    if (group) {
      reqBody.group = group;
    }

    if (subject) {
      reqBody.subject = { $in: { subject } };
    }

    if (studentId) {
      reqBody.records.studentId = studentId;
    }

    if (status) {
      reqBody.records.status = status;
    }

    const attendanceRecord: any = await Attendance.find(reqBody)
      .populate({
        path: "records.studentId",
        model: "Student",
        select: "firstName lastName studentId",
      })
      .populate({ path: "group", model: "Group", select: "name" })
      .populate({ path: "subject", model: "Subject", select: "name" })
      .populate({
        path: "teacher",
        model: "User",
        select: "firstName lastName",
      })
      .lean();

    const studentAttendanceMap: any = {};

    attendanceRecord?.forEach((record: any) => {
      const totalClasses = attendanceRecord.length;

      record.records.forEach((student: any) => {
        const studentId = student?.studentId?.studentId;
        const name = `${student?.studentId?.firstName} ${student?.studentId?.lastName}`;

        if (!studentAttendanceMap[studentId]) {
          studentAttendanceMap[studentId] = {
            ...studentAttendanceMap[studentId],
            studentId,
            name,
            totalClasses,
            classesAttended: 0,
          };
        }

        if (student.status === "present") {
          studentAttendanceMap[studentId].classesAttended += 1;
        }
      });
    });

    const reportData = Object.values(studentAttendanceMap).map(
      (student: any) => ({
        studentId: student.studentId,
        name: student.name,
        totalClasses: student.totalClasses,
        classesAttended: student.classesAttended,
        attendancePercentage:
          (student.classesAttended / student.totalClasses) * 100,
      })
    );

    const groupName = attendanceRecord[0]?.group?.name;
    const subjectName = attendanceRecord[0]?.subject?.name;
    const teacherName = `${attendanceRecord[0]?.teacher?.firstName} ${attendanceRecord[0]?.teacher?.lastName}`;

    const data = {
      reportData,
      subjectName,
      groupName,
      teacherName,
      // attendanceChartData: reportData.map(
      //   (student) => student.attendancePercentage
      // ),
      // studentNames: reportData.map((item: any) => item.name),
      imageUrl:
        "https://sclondon.org.uk/demo/static/media/logo-transparent.1cf57aac88c0a22d1762.png",
    };

    const browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    const page = await browser.newPage();
    const content = await compile("attendance-report-group", data);
    await page.setContent(content, { waitUntil: "networkidle2" });
    await page.emulateMediaType("screen");
    const pdfPath = path.join(
      __dirname,
      "../../public/temp",
      `attendance_report_group${groupName}_${subjectName}.pdf`
    );

    const pdfBuffer = await page.pdf({
      path: pdfPath,
      format: "A4",
      printBackground: true,
    });

    await browser.close();

    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="attendance_report_${groupName}_${subjectName}.pdf"`,
      "Content-Length": pdfBuffer.length,
    });
    res.sendFile(pdfPath);
  }
);

// @desc Get Attendance Report
// @route GET /api/v1/reports/attendance
// @access Private/Admin
const getAttendanceReport = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { groupId, subjectId, startDate, endDate, status, studentId } =
      req.query;
    const reqBody: any = {};

    if (!startDate || !endDate) {
      res.status(400);
      throw new Error("Please provide start and end date");
    }

    reqBody.date = {
      $gte: new Date(startDate as string).toISOString(),
      $lte: new Date(endDate as string).toISOString(),
    };

    if (groupId) {
      reqBody.group = groupId;
    }

    if (subjectId) {
      reqBody.subject = subjectId;
    }

    if (studentId) {
      reqBody.records.studentId = studentId;
    }

    if (status) {
      reqBody.records.status = status;
    }

    // const attendanceRecord = await Attendance.aggregate([
    //   { $match: { ...reqBody } },
    //   { $unwind: "$records" },
    //   {
    //     $match: {
    //       ...(status && { "records.status": status }),
    //       ...(studentId && { "records.studentId": studentId }),
    //     },
    //   },
    //   {
    //     $group: {
    //       _id: "$records.studentId",
    //       totalClasses: { $sum: 1 },
    //       classesAttended: {
    //         $sum: {
    //           $cond: [{ $eq: ["$records.status", "present"] }, 1, 0],
    //         },
    //       },
    //     },
    //   },

    //   {
    //     $lookup: {
    //       from: "students",
    //       localField: "_id",
    //       foreignField: "_id",
    //       as: "studentDetails",
    //     },
    //   },
    //   {
    //     $unwind: "$studentDetails",
    //   },
    //   {
    //     $project: {
    //       studentId: "$_id",
    //       studentName: `$studentDetails.firstName $studentDetails.lastName`,
    //       totalClasses: 1,
    //       classesAttended: 1,
    //       attendancePercentage: {
    //         $multiply: [
    //           { $divide: ["$classesAttended", "$totalClasses"] },
    //           100,
    //         ],
    //       },
    //     },
    //   },
    //   { $sort: { attendancePercentage: -1 } },
    // ]);

    const attendanceRecord = await Attendance.find(reqBody)
      .populate({
        path: "records.studentId",
        model: "Student",
        select: "firstName lastName",
      })
      .populate({ path: "group", model: "Group", select: "name" })
      .populate({ path: "subject", model: "Subject", select: "name" })
      .populate({
        path: "teacher",
        model: "User",
        select: "firstName lastName",
      })
      .lean();

    const reportData = attendanceRecord?.map((record) => {
      const totalClasses = record.records.length;
      const presentClasses = record.records.filter(
        (item) => item.status === "present"
      ).length;
      const attendancePercentage = (presentClasses / totalClasses) * 100;

      return {
        date: record.date,
        group: record.group,
        subject: record.subject,
        teacher: record.teacher,
        attendancePercentage,
        records: record.records,
      };
    });

    return res.json(new APIResponse(200, reportData));
  }
);

// @desc Get Group Attendance Report
// @route GET /api/v1/reports/attendance/group
// @access Private
const getGroupAttendanceReport = asyncHandler(async (req, res) => {
  const { group, subject, startDate, endDate, status, studentId } = req.query;
  const reqBody: any = {};

  reqBody.date = {
    $gte: new Date(startDate as string).toISOString(),
    $lte: new Date(endDate as string).toISOString(),
  };

  if (group) {
    reqBody.group = group;
  }

  if (subject) {
    reqBody.subject = { $in: subject };
  }

  if (studentId) {
    reqBody.records.studentId = studentId;
  }

  if (status) {
    reqBody.records.status = { $in: status };
  }

  const attendanceRecord = await Attendance.find(reqBody)
    .populate({
      path: "records.studentId",
      model: "Student",
      select: "firstName lastName studentId",
    })
    .populate({ path: "group", model: "Group", select: "name" })
    .populate({ path: "subject", model: "Subject", select: "name" })
    .populate({ path: "teacher", model: "User", select: "firstName, lastName" })
    .populate({ path: "subject", model: "Subject", select: "name" })
    .lean();

  const studentAttendanceMap: any = {};

  attendanceRecord?.forEach((record) => {
    const totalClasses = attendanceRecord.length;
    record.records.forEach((student: any) => {
      const studentId = student?.studentId?.studentId;
      const name = `${student?.studentId?.firstName} ${student?.studentId?.lastName}`;

      if (!studentAttendanceMap[studentId]) {
        studentAttendanceMap[studentId] = {
          ...studentAttendanceMap[studentId],
          studentId,
          name,
          totalClasses,
          classesAttended: 0,
        };
      }

      if (student.status === "present") {
        studentAttendanceMap[studentId].classesAttended += 1;
      }
    });
  });

  const reportData = Object.values(studentAttendanceMap).map(
    (student: any) => ({
      studentId: student.studentId,
      name: student.name,
      totalClasses: student.totalClasses,
      classesAttended: student.classesAttended,
      attendancePercentage:
        (student.classesAttended / student.totalClasses) * 100,
    })
  );

  res.json(new APIResponse(200, reportData));
});

// @desc Download Group Attendance Report
// @route GET /api/v1/reports/attendance/group/download
// @access Private
const downloadGroupAttendanceReportPdf = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { group, subject, startDate, endDate, status, studentId } = req.query;
    const reqBody: any = {};

    if (!startDate || !endDate) {
      res.status(400);
      throw new Error("Please provide start and end date");
    }

    reqBody.date = {
      $gte: new Date(startDate as string).toISOString(),
      $lte: new Date(endDate as string).toISOString(),
    };

    if (group) {
      reqBody.group = group;
    }

    if (subject) {
      reqBody.subject = { $in: { subject } };
    }

    if (studentId) {
      reqBody.records.studentId = studentId;
    }

    if (status) {
      reqBody.records.status = status;
    }

    const attendanceRecord: any = await Attendance.find(reqBody)
      .populate({
        path: "records.studentId",
        model: "Student",
        select: "firstName lastName studentId",
      })
      .populate({ path: "group", model: "Group", select: "name" })
      .populate({ path: "subject", model: "Subject", select: "name" })
      .populate({
        path: "teacher",
        model: "User",
        select: "firstName lastName",
      })
      .lean();

    const studentAttendanceMap: any = {};

    attendanceRecord?.forEach((record: any) => {
      const totalClasses = attendanceRecord.length;

      record.records.forEach((student: any) => {
        const studentId = student?.studentId?.studentId;
        const name = `${student?.studentId?.firstName} ${student?.studentId?.lastName}`;

        if (!studentAttendanceMap[studentId]) {
          studentAttendanceMap[studentId] = {
            ...studentAttendanceMap[studentId],
            studentId,
            name,
            totalClasses,
            classesAttended: 0,
          };
        }

        if (student.status === "present") {
          studentAttendanceMap[studentId].classesAttended += 1;
        }
      });
    });

    const reportData = Object.values(studentAttendanceMap).map(
      (student: any) => ({
        studentId: student.studentId,
        name: student.name,
        totalClasses: student.totalClasses,
        classesAttended: student.classesAttended,
        attendancePercentage:
          (student.classesAttended / student.totalClasses) * 100,
      })
    );

    const groupName = attendanceRecord[0]?.group?.name;
    const subjectName = attendanceRecord[0]?.subject?.name;
    const teacherName = `${attendanceRecord[0]?.teacher?.firstName} ${attendanceRecord[0]?.teacher?.lastName}`;

    const data = {
      reportData,
      subjectName,
      groupName,
      teacherName,
      // attendanceChartData: reportData.map(
      //   (student) => student.attendancePercentage
      // ),
      // studentNames: reportData.map((item: any) => item.name),
      imageUrl:
        "https://sclondon.org.uk/demo/static/media/logo-transparent.1cf57aac88c0a22d1762.png",
    };

    const browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    const page = await browser.newPage();
    const content = await compile("attendance-report-group", data);
    await page.setContent(content, { waitUntil: "networkidle2" });
    await page.emulateMediaType("screen");
    const pdfPath = path.join(
      __dirname,
      "../../public/temp",
      `attendance_report_group${groupName}_${subjectName}.pdf`
    );

    const pdfBuffer = await page.pdf({
      path: pdfPath,
      format: "A4",
      printBackground: true,
    });

    await browser.close();

    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="attendance_report_${groupName}_${subjectName}.pdf"`,
      "Content-Length": pdfBuffer.length,
    });
    res.sendFile(pdfPath);
  }
);

export {
  getAttendanceReport,
  downloadGroupAttendanceReportPdf,
  getGroupAttendanceReport,
  getStudentAttendanceReport,
  downloadStudentAttendanceReportPdf,
};
