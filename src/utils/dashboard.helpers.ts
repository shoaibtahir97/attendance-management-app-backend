import dayjs from "dayjs";
import { Types } from "mongoose";
import {
  AttendanceCounts,
  DashboardTimetableRow,
  WeekRange,
} from "../@types/dashboard";
import { Attendance } from "../models/attendance.model";
import { Course } from "../models/course.model";
import { Group } from "../models/group.model";
import { Student, STUDENT_STATUSES } from "../models/student.model";
import { TimeTable } from "../models/timeTable.model";
import { User } from "../models/user.model";

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const round1 = (n: number) => Math.round(n * 10) / 10;
const pctOf = (part: number, total: number) =>
  total === 0 ? 0 : round1((part / total) * 100);

// Monday-based week containing `date`
export const getWeekRange = (date: Date = new Date()): WeekRange => {
  const d = dayjs(date);
  const start = d.subtract((d.day() + 6) % 7, "day").startOf("day");
  return { start: start.toDate(), end: start.add(6, "day").endOf("day").toDate() };
};

// Active groups in scope. Admin: all. Teacher: groups on their timetable.
export const getScopeGroups = async (role: string, teacherId: Types.ObjectId) => {
  const filter: Record<string, any> = { isArchived: { $ne: true } };
  if (role !== "admin") {
    const groupIds = await TimeTable.distinct("group", {
      "entries.teacher": teacherId,
    });
    filter._id = { $in: groupIds };
  } else {
    filter.isActive = { $ne: false };
  }
  return Group.find(filter)
    .select("name course")
    .populate("course", "name")
    .lean<any[]>();
};

export const getStudentStatus = async (groupIds: Types.ObjectId[], isAdmin: boolean) => {
  const match = isAdmin ? {} : { group: { $in: groupIds } };
  const rows = await Student.aggregate([
    { $match: match },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const counts = new Map<string, number>(rows.map((r) => [r._id, r.count]));
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  const chart = STUDENT_STATUSES.map((status) => ({
    status,
    count: counts.get(status) ?? 0,
  }));
  const table = chart.map((c) => ({ ...c, percentage: pctOf(c.count, total) }));
  return { total, chart, table };
};

const countRecords = (sessions: any[]): AttendanceCounts => {
  const c = { present: 0, absent: 0, leave: 0 };
  for (const s of sessions)
    for (const r of s.records ?? []) {
      if (r.status in c) c[r.status as keyof typeof c]++;
    }
  const total = c.present + c.absent + c.leave;
  return { ...c, pct: pctOf(c.present, total) };
};

export const getWeekSessions = (
  groupIds: Types.ObjectId[],
  range: WeekRange,
  teacherId?: Types.ObjectId
) =>
  Attendance.find({
    date: { $gte: range.start, $lte: range.end },
    group: { $in: groupIds },
    ...(teacherId ? { teacher: teacherId } : {}),
  })
    .select("date group subject startTime records.status")
    .lean<any[]>();

export const buildAttendance = (
  sessions: any[],
  groups: any[],
  range: WeekRange
) => {
  const overall = countRecords(sessions);

  const byDay = Array.from({ length: 7 }, (_, i) => {
    const day = dayjs(range.start).add(i, "day");
    const daySessions = sessions.filter((s) => dayjs(s.date).isSame(day, "day"));
    return {
      date: day.format("YYYY-MM-DD"),
      day: DAYS[i],
      sessions: daySessions.length,
      ...countRecords(daySessions),
    };
  });

  const courseOfGroup = new Map<string, { _id: string; name: string }>();
  for (const g of groups)
    if (g.course)
      courseOfGroup.set(String(g._id), {
        _id: String(g.course._id),
        name: g.course.name,
      });

  const perCourse = new Map<string, { name: string; sessions: any[] }>();
  for (const s of sessions) {
    const course = courseOfGroup.get(String(s.group));
    if (!course) continue;
    const entry = perCourse.get(course._id) ?? { name: course.name, sessions: [] };
    entry.sessions.push(s);
    perCourse.set(course._id, entry);
  }
  const byCourse = [...perCourse.entries()].map(([courseId, v]) => ({
    courseId,
    course: v.name,
    sessions: v.sessions.length,
    ...countRecords(v.sessions),
  }));

  return { overall, byDay, byCourse };
};

// All-time attendance per student (active students only), lowest first
export const getLowAttendanceStudents = (
  groupIds: Types.ObjectId[],
  threshold: number,
  teacherId?: Types.ObjectId
) =>
  Attendance.aggregate([
    {
      $match: {
        group: { $in: groupIds },
        ...(teacherId ? { teacher: teacherId } : {}),
      },
    },
    { $unwind: "$records" },
    {
      $group: {
        _id: "$records.studentId",
        present: { $sum: { $cond: [{ $eq: ["$records.status", "present"] }, 1, 0] } },
        total: { $sum: 1 },
      },
    },
    { $addFields: { pct: { $round: [{ $multiply: [{ $divide: ["$present", "$total"] }, 100] }, 1] } } },
    { $match: { pct: { $lt: threshold } } },
    { $sort: { pct: 1 } },
    { $limit: 50 },
    { $lookup: { from: "students", localField: "_id", foreignField: "_id", as: "student" } },
    { $unwind: "$student" },
    { $match: { "student.status": "active" } },
    { $lookup: { from: "groups", localField: "student.group", foreignField: "_id", as: "group" } },
    { $unwind: "$group" },
    {
      $project: {
        _id: 0,
        studentId: "$student.studentId",
        name: { $concat: ["$student.firstName", " ", "$student.lastName"] },
        group: "$group.name",
        present: 1,
        total: 1,
        pct: 1,
      },
    },
  ]);

// Timetable entries for the week, each tagged with its date and whether attendance was marked
export const buildTimetable = async (
  groupIds: Types.ObjectId[],
  range: WeekRange,
  sessions: any[],
  teacherId?: Types.ObjectId
) => {
  const entries = await TimeTable.aggregate([
    { $match: { group: { $in: groupIds } } },
    { $unwind: "$entries" },
    ...(teacherId ? [{ $match: { "entries.teacher": teacherId } }] : []),
    { $lookup: { from: "groups", localField: "group", foreignField: "_id", as: "group" } },
    { $unwind: "$group" },
    { $lookup: { from: "subjects", localField: "entries.subject", foreignField: "_id", as: "subject" } },
    { $unwind: "$subject" },
    { $lookup: { from: "users", localField: "entries.teacher", foreignField: "_id", as: "teacher" } },
    { $unwind: "$teacher" },
    {
      $project: {
        _id: 0,
        group: { _id: "$group._id", name: "$group.name" },
        subject: { _id: "$subject._id", name: "$subject.name" },
        teacher: { _id: "$teacher._id", firstName: "$teacher.firstName", lastName: "$teacher.lastName" },
        dayOfWeek: "$entries.dayOfWeek",
        startTime: "$entries.startTime",
        endTime: "$entries.endTime",
        room: "$entries.room",
      },
    },
  ]);

  const sessionKey = (date: string, group: any, subject: any, start: string) =>
    `${date}|${group}|${subject}|${start}`;
  const marked = new Map<string, any>();
  for (const s of sessions)
    marked.set(
      sessionKey(dayjs(s.date).format("YYYY-MM-DD"), s.group, s.subject, s.startTime),
      s
    );

  const week: DashboardTimetableRow[] = entries
    .map((e) => {
      const date = dayjs(range.start)
        .add(Math.max(DAYS.indexOf(e.dayOfWeek), 0), "day")
        .format("YYYY-MM-DD");
      const session = marked.get(sessionKey(date, e.group._id, e.subject._id, e.startTime));
      return {
        ...e,
        date,
        marked: !!session,
        attendancePct: session ? countRecords([session]).pct : null,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));

  const today = dayjs().format("YYYY-MM-DD");
  const classesChart = DAYS.map((day) => {
    const rows = week.filter((r) => r.dayOfWeek === day);
    return { day, scheduled: rows.length, marked: rows.filter((r) => r.marked).length };
  });

  return {
    timetable: {
      today: week.filter((r) => r.date === today),
      week: DAYS.map((day) => ({ day, entries: week.filter((r) => r.dayOfWeek === day) })),
    },
    classesThisWeek: { chart: classesChart, table: week },
  };
};

export const getRunningCourses = async (groups: any[], isAdmin: boolean) => {
  const now = new Date();
  const courses = await Course.find({
    semesters: { $elemMatch: { startDate: { $lte: now }, endDate: { $gte: now } } },
  }).lean<any[]>();

  const groupsPerCourse = new Map<string, number>();
  for (const g of groups)
    if (g.course) {
      const id = String(g.course._id);
      groupsPerCourse.set(id, (groupsPerCourse.get(id) ?? 0) + 1);
    }

  const studentRows = await Student.aggregate([
    {
      $match: {
        status: "active",
        ...(isAdmin ? {} : { group: { $in: groups.map((g) => g._id) } }),
      },
    },
    { $group: { _id: "$courseName", count: { $sum: 1 } } },
  ]);
  const studentsPerCourse = new Map<string, number>(
    studentRows.map((r) => [String(r._id), r.count])
  );

  const table = courses
    .filter((c) => isAdmin || groupsPerCourse.has(String(c._id)))
    .map((c) => {
      const sem = c.semesters.find(
        (s: any) => s.startDate <= now && s.endDate >= now
      );
      return {
        _id: c._id,
        name: c.name,
        type: c.type,
        intake: c.intake,
        currentYear: sem.year,
        currentSemester: sem.semester,
        semesterEnds: sem.endDate,
        onBreak: (sem.breaks ?? []).some(
          (b: any) => b.startDate <= now && b.endDate >= now
        ),
        groups: groupsPerCourse.get(String(c._id)) ?? 0,
        activeStudents: studentsPerCourse.get(String(c._id)) ?? 0,
      };
    });

  return {
    chart: table.map((c) => ({ course: c.name, activeStudents: c.activeStudents })),
    table,
  };
};

export const countActiveTeachers = () =>
  User.countDocuments({ role: "teacher", isActive: { $ne: false } });
