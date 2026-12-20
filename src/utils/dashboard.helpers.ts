import dayjs, { Dayjs } from "dayjs";
import { Types } from "mongoose";
import {
  AttendanceCounts,
  DateRange,
  RangeSession,
  TimetableEntryRow,
  TodayClassRow,
  TodayClassStatus,
  TrendGranularity,
} from "../@types/dashboard";
import { Attendance } from "../models/attendance.model";
import { Course } from "../models/course.model";
import { Group } from "../models/group.model";
import { Student } from "../models/student.model";
import { TimeTable } from "../models/timeTable.model";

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
const pctOrNull = (part: number, total: number): number | null =>
  total === 0 ? null : round1((part / total) * 100);

// Monday-based name of the day, matching TimeTable.dayOfWeek
export const dayNameOf = (d: Dayjs) => DAYS[(d.day() + 6) % 7] ?? "";

// "HH:mm" -> minutes since midnight, or null when the time is missing/invalid
const toMinutes = (hhmm: string | undefined): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm ?? "");
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
};

const sessionKey = (date: string, group: unknown, subject: unknown, startTime: string) =>
  `${date}|${String(group)}|${String(subject)}|${startTime}`;

// Monday-based week containing `date`
export const getWeekRange = (date: Date = new Date()): DateRange => {
  const d = dayjs(date);
  const start = d.subtract((d.day() + 6) % 7, "day").startOf("day");
  return { start: start.toDate(), end: start.add(6, "day").endOf("day").toDate() };
};

// Chart granularity for a range: daily for a month or less, weekly for up to ~6 months, else monthly
export const chooseGranularity = (days: number): TrendGranularity =>
  days <= 31 ? "day" : days <= 186 ? "week" : "month";

// Active groups in scope. Admin: all. Teacher: groups on their timetable.
// Course semesters/breaks are populated because teaching-day checks need them.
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
    .populate("course", "name semesters")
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
  const pick = (...statuses: string[]) => {
    const count = statuses.reduce((sum, s) => sum + (counts.get(s) ?? 0), 0);
    return { count, pct: pctOf(count, total) };
  };
  return {
    total,
    active: pick("active"),
    inactive: pick("inactive"),
    withdrawn: pick("withdrawn"),
    graduated: pick("graduated"),
    droppedSuspended: pick("dropped", "suspended"),
  };
};

// Attendance sessions in the range, reduced to counts in the database (records are not sent to Node)
export const getRangeSessions = (
  groupIds: Types.ObjectId[],
  range: DateRange,
  teacherId?: Types.ObjectId
) =>
  Attendance.aggregate<RangeSession>([
    {
      $match: {
        date: { $gte: range.start, $lte: range.end },
        group: { $in: groupIds },
        ...(teacherId ? { teacher: teacherId } : {}),
      },
    },
    {
      $project: {
        _id: 0,
        date: 1,
        group: 1,
        subject: 1,
        startTime: 1,
        present: {
          $size: { $filter: { input: "$records", as: "r", cond: { $eq: ["$$r.status", "present"] } } },
        },
        absent: {
          $size: { $filter: { input: "$records", as: "r", cond: { $eq: ["$$r.status", "absent"] } } },
        },
        leave: {
          $size: { $filter: { input: "$records", as: "r", cond: { $eq: ["$$r.status", "leave"] } } },
        },
        total: { $size: "$records" },
      },
    },
  ]);

// Timetable entries for every group in scope, flattened with group/subject/teacher names
export const getTimetableEntries = (groupIds: Types.ObjectId[], teacherId?: Types.ObjectId) =>
  TimeTable.aggregate<TimetableEntryRow>([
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

export const groupEntriesByDay = (entries: TimetableEntryRow[]) => {
  const map = new Map<string, TimetableEntryRow[]>();
  for (const e of entries) {
    const list = map.get(e.dayOfWeek) ?? [];
    list.push(e);
    map.set(e.dayOfWeek, list);
  }
  return map;
};

// Index sessions by the same key the timetable uses: date|group|subject|startTime
export const indexSessions = (sessions: RangeSession[]) => {
  const map = new Map<string, RangeSession>();
  for (const s of sessions)
    map.set(
      sessionKey(dayjs(s.date).format("YYYY-MM-DD"), s.group, s.subject, s.startTime),
      s
    );
  return map;
};

const overlapsSpan = (span: { startDate: Date; endDate: Date }, from: Date, to: Date) =>
  new Date(span.startDate) <= to && new Date(span.endDate) >= from;

// A course "runs" in a window when one of its semesters overlaps it
export const courseRunsIn = (group: any, range: DateRange) =>
  (group?.course?.semesters ?? []).some((sem: any) => overlapsSpan(sem, range.start, range.end));

// A group teaches on a day when the day falls inside a semester and not inside a break
const isTeachingDay = (group: any, day: Dayjs) => {
  const from = day.startOf("day").toDate();
  const to = day.endOf("day").toDate();
  return (group?.course?.semesters ?? []).some(
    (sem: any) =>
      overlapsSpan(sem, from, to) &&
      !(sem.breaks ?? []).some((b: any) => overlapsSpan(b, from, to))
  );
};

interface ScheduledClass {
  entry: TimetableEntryRow;
  session: RangeSession | undefined;
  startMin: number | null;
  endMin: number | null;
}

// Every class scheduled on one calendar day, sorted by start time
const scheduleForDay = (
  day: Dayjs,
  entriesByDay: Map<string, TimetableEntryRow[]>,
  groupsById: Map<string, any>,
  sessionsByKey: Map<string, RangeSession>
): ScheduledClass[] => {
  const date = day.format("YYYY-MM-DD");
  const out: ScheduledClass[] = [];
  for (const entry of entriesByDay.get(dayNameOf(day)) ?? []) {
    if (!isTeachingDay(groupsById.get(String(entry.group._id)), day)) continue;
    out.push({
      entry,
      session: sessionsByKey.get(
        sessionKey(date, entry.group._id, entry.subject._id, entry.startTime)
      ),
      startMin: toMinutes(entry.startTime),
      endMin: toMinutes(entry.endTime),
    });
  }
  return out.sort((a, b) => (a.startMin ?? 1e9) - (b.startMin ?? 1e9));
};

// Scheduled / marked / elapsed / unmarked-elapsed classes across the range.
// Days before today are elapsed; today is elapsed once its end time has passed.
export const buildClassStats = (
  entriesByDay: Map<string, TimetableEntryRow[]>,
  groupsById: Map<string, any>,
  sessionsByKey: Map<string, RangeSession>,
  range: DateRange,
  now: Dayjs
) => {
  const todayStr = now.format("YYYY-MM-DD");
  const nowMin = now.hour() * 60 + now.minute();
  const stats = { inRange: 0, marked: 0, elapsed: 0, unmarkedElapsed: 0 };

  const last = dayjs(range.end).startOf("day");
  for (let day = dayjs(range.start).startOf("day"); !day.isAfter(last); day = day.add(1, "day")) {
    const date = day.format("YYYY-MM-DD");
    for (const c of scheduleForDay(day, entriesByDay, groupsById, sessionsByKey)) {
      const elapsed =
        date < todayStr || (date === todayStr && c.endMin !== null && c.endMin <= nowMin);
      stats.inRange++;
      if (c.session) stats.marked++;
      if (elapsed) {
        stats.elapsed++;
        if (!c.session) stats.unmarkedElapsed++;
      }
    }
  }
  return stats;
};

const statusOf = (c: ScheduledClass, nowMin: number): TodayClassStatus => {
  if (c.session) return "marked";
  if (c.startMin === null || c.endMin === null) return "time_not_set";
  if (nowMin < c.startMin) return "upcoming";
  if (nowMin < c.endMin) return "in_progress";
  return "overdue";
};

// Today's classes with status, plus the header summary. Independent of the range filter.
export const buildTodaysClasses = (
  entriesByDay: Map<string, TimetableEntryRow[]>,
  groupsById: Map<string, any>,
  todaySessionsByKey: Map<string, RangeSession>,
  now: Dayjs
) => {
  const nowMin = now.hour() * 60 + now.minute();
  const scheduled = scheduleForDay(now, entriesByDay, groupsById, todaySessionsByKey);

  const classes: TodayClassRow[] = scheduled.map((c) => {
    const status = statusOf(c, nowMin);
    return {
      ...c.entry,
      status,
      registerTaken: !!c.session,
      attendancePct: c.session ? pctOrNull(c.session.present, c.session.total) : null,
      startsInMinutes: status === "upcoming" && c.startMin !== null ? c.startMin - nowMin : null,
    };
  });

  const count = (status: TodayClassStatus) => classes.filter((c) => c.status === status).length;
  const marked = scheduled.filter((c) => c.session);
  const markedPresent = marked.reduce((n, c) => n + (c.session?.present ?? 0), 0);
  const markedTotal = marked.reduce((n, c) => n + (c.session?.total ?? 0), 0);

  return {
    date: now.format("YYYY-MM-DD"),
    summary: {
      total: classes.length,
      inProgress: count("in_progress"),
      marked: count("marked"),
      overdue: count("overdue"),
      upcoming: count("upcoming"),
      timeNotSet: count("time_not_set"),
      attendancePct: pctOrNull(markedPresent, markedTotal),
    },
    classes,
  };
};

export const countsOf = (sessions: RangeSession[]): AttendanceCounts => {
  let present = 0;
  let absent = 0;
  let leave = 0;
  for (const s of sessions) {
    present += s.present;
    absent += s.absent;
    leave += s.leave;
  }
  const total = present + absent + leave;
  return { present, absent, leave, total, pct: pctOrNull(present, total) };
};

// Sessions whose course runs inside the range, with the overall and per-course attendance
export const buildAttendanceCard = (
  sessions: RangeSession[],
  groupsById: Map<string, any>
) => {
  const perCourse = new Map<string, { course: string; sessions: RangeSession[] }>();
  for (const s of sessions) {
    const course = groupsById.get(String(s.group))?.course;
    if (!course) continue;
    const id = String(course._id);
    const entry = perCourse.get(id) ?? { course: course.name, sessions: [] as RangeSession[] };
    entry.sessions.push(s);
    perCourse.set(id, entry);
  }
  const byCourse = [...perCourse.entries()]
    .map(([courseId, v]) => ({
      courseId,
      course: v.course,
      sessions: v.sessions.length,
      ...countsOf(v.sessions),
    }))
    .sort((a, b) => a.course.localeCompare(b.course));

  return { ...countsOf(sessions), sessionsMarked: sessions.length, byCourse };
};

// Attendance % per bucket across the range. Empty buckets are kept so the chart axis is complete.
export const buildAttendanceTrend = (
  sessions: RangeSession[],
  range: DateRange,
  granularity: TrendGranularity
) => {
  const bucketStart = (d: Dayjs) =>
    granularity === "week"
      ? d.subtract((d.day() + 6) % 7, "day").startOf("day")
      : granularity === "month"
        ? d.startOf("month")
        : d.startOf("day");

  const byBucket = new Map<string, RangeSession[]>();
  for (const s of sessions) {
    const key = bucketStart(dayjs(s.date)).format("YYYY-MM-DD");
    const list = byBucket.get(key) ?? [];
    list.push(s);
    byBucket.set(key, list);
  }

  const from = dayjs(range.start).startOf("day");
  const to = dayjs(range.end).startOf("day");
  const buckets = [];
  for (let cursor = bucketStart(from); !cursor.isAfter(to); ) {
    const next = cursor.add(1, granularity);
    const bucketFrom = cursor.isBefore(from) ? from : cursor;
    const lastDay = next.subtract(1, "day");
    const bucketTo = lastDay.isAfter(to) ? to : lastDay;
    const list = byBucket.get(cursor.format("YYYY-MM-DD")) ?? [];

    const label =
      granularity === "day"
        ? bucketFrom.format("ddd DD MMM")
        : granularity === "week"
          ? `${bucketFrom.format("DD MMM")} – ${bucketTo.format("DD MMM")}`
          : bucketFrom.format("MMM YYYY");

    buckets.push({
      label,
      startDate: bucketFrom.format("YYYY-MM-DD"),
      endDate: bucketTo.format("YYYY-MM-DD"),
      sessions: list.length,
      ...countsOf(list),
    });
    cursor = next;
  }
  return buckets;
};

// All-time-in-range attendance per student (active students only), lowest first
export const getLowAttendanceStudents = async (
  groupIds: Types.ObjectId[],
  range: DateRange,
  threshold: number,
  teacherId?: Types.ObjectId
) => {
  const [result] = await Attendance.aggregate([
    {
      $match: {
        date: { $gte: range.start, $lte: range.end },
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
    { $lookup: { from: "students", localField: "_id", foreignField: "_id", as: "student" } },
    { $unwind: "$student" },
    // Filter inactive students before limiting, so they cannot take up the top rows
    { $match: { "student.status": "active" } },
    { $lookup: { from: "groups", localField: "student.group", foreignField: "_id", as: "group" } },
    { $unwind: "$group" },
    { $sort: { pct: 1, "student.lastName": 1 } },
    {
      $facet: {
        count: [{ $count: "total" }],
        students: [
          { $limit: 10 },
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
        ],
      },
    },
  ]);

  return {
    total: result?.count?.[0]?.total ?? 0,
    students: (result?.students ?? []) as any[],
  };
};

// Courses with a semester containing today. Groups and active students are limited to the caller's scope.
export const getRunningCourses = async (groups: any[], isAdmin: boolean, now: Date) => {
  const dayStart = dayjs(now).startOf("day").toDate();
  const dayEnd = dayjs(now).endOf("day").toDate();

  const courses = await Course.find({
    semesters: { $elemMatch: { startDate: { $lte: dayEnd }, endDate: { $gte: dayStart } } },
  }).lean<any[]>();

  const groupsByCourse = new Map<string, { _id: string; name: string }[]>();
  for (const g of groups)
    if (g.course) {
      const id = String(g.course._id);
      const list = groupsByCourse.get(id) ?? [];
      list.push({ _id: String(g._id), name: g.name });
      groupsByCourse.set(id, list);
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
    .filter((c) => isAdmin || groupsByCourse.has(String(c._id)))
    .map((c) => {
      const sem = c.semesters.find(
        (s: any) => s.startDate <= dayEnd && s.endDate >= dayStart
      );
      const groupList = groupsByCourse.get(String(c._id)) ?? [];
      return {
        _id: c._id,
        name: c.name,
        type: c.type,
        intake: c.intake,
        currentYear: sem.year,
        currentSemester: sem.semester,
        cohortStartDate: sem.startDate,
        cohortEndDate: sem.endDate,
        onBreak: (sem.breaks ?? []).some(
          (b: any) => b.startDate <= now && b.endDate >= now
        ),
        groupCount: groupList.length,
        groups: groupList,
        activeStudents: studentsPerCourse.get(String(c._id)) ?? 0,
      };
    });

  const earliestSemesterEnd = table.reduce<Date | null>(
    (min, c) => (min === null || c.cohortEndDate < min ? c.cohortEndDate : min),
    null
  );

  return { earliestSemesterEnd, courses: table };
};
