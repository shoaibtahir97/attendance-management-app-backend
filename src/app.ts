import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";

const app = express();
const limit = "16kb";
// CORS
const allowedOrigins = process.env.CORS_ORIGIN.includes(",")
  ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
  : process.env.CORS_ORIGIN;

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

app.use(express.json({ limit })); //Configure JSON with a limit
app.use(express.urlencoded({ extended: true, limit })); //Passing data in url query params
app.use(express.static("public"));
app.use(cookieParser());

// Routes Import
import admissionRouter from "./routes/admission.route";
import attendanceRouter from "./routes/attendance.route";
import courseRouter from "./routes/course.route";
import dashboardRouter from "./routes/dashboard.route";
import groupRouter from "./routes/group.route";
import mailRouter from "./routes/mail.route";
import mailRouterV2 from "./routes/mailv2.route";
import notesRouter from "./routes/note.route";
import noticeRouter from "./routes/notice.route";
import reportRouter from "./routes/reports.route";
import studentRouter from "./routes/student.route";
import subjectRouter from "./routes/subject.route";
import templateRouter from "./routes/template.route";
import timetableRouter from "./routes/timetable.route";
import userRouter from "./routes/user.route";
import warningLetterRouter from "./routes/warningLetter.route";
import { errorHandler, notFound } from "./utils/APIError";

app.use("/api/v1/admissions", admissionRouter);
app.use("/api/v1/attendance", attendanceRouter);
app.use("/api/v1/courses", courseRouter);
app.use("/api/v1/dashboard", dashboardRouter);
app.use("/api/v1/groups", groupRouter);
app.use("/api/v1/mail", mailRouter);
app.use("/api/v2/mail", mailRouterV2);
app.use("/api/v1/notes", notesRouter);
app.use("/api/v1/notice", noticeRouter);
app.use("/api/v1/reports", reportRouter);
app.use("/api/v1/students", studentRouter);
app.use("/api/v1/subjects", subjectRouter);
app.use("/api/v1/templates", templateRouter);
app.use("/api/v1/timetable", timetableRouter);
app.use("/api/v1/users", userRouter);
app.use("/api/v1/warningLetter", warningLetterRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
