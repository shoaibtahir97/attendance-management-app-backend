import dayjs, { Dayjs } from "dayjs";
import { DateRange } from "../@types/dashboard";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
import {
  buildAttendanceCard,
  buildAttendanceTrend,
  buildClassStats,
  buildTodaysClasses,
  chooseGranularity,
  courseRunsIn,
  getLowAttendanceStudents,
  getRangeSessions,
  getRunningCourses,
  getScopeGroups,
  getStudentStatus,
  getTimetableEntries,
  getWeekRange,
  groupEntriesByDay,
  indexSessions,
} from "../utils/dashboard.helpers";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_DAYS = 366;

// Accepts only a real calendar date in YYYY-MM-DD (rejects e.g. 2026-02-30)
const parseDay = (value: unknown): Dayjs | null => {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return null;
  const d = dayjs(value);
  return d.isValid() && d.format("YYYY-MM-DD") === value ? d : null;
};

// @desc Get Dashboard (admin: system-wide, teacher: own groups and sessions)
// @route GET /api/v1/dashboard?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD&threshold=75
// @access Private
// startDate/endDate are both optional (default: current Mon–Sun week) but must be sent together.

const getDashboard = asyncHandler(async (req, res): Promise<any> => {
  const { _id, role } = req.user;
  const isAdmin = role === "admin";

  const { startDate, endDate, threshold: thresholdQuery } = req.query;

  const threshold = thresholdQuery === undefined ? 75 : Number(thresholdQuery);
  if (Number.isNaN(threshold) || threshold < 0 || threshold > 100) {
    res.status(400);
    throw new Error("threshold must be a number between 0 and 100");
  }

  let range: DateRange;
  if (startDate === undefined && endDate === undefined) {
    range = getWeekRange();
  } else {
    const start = parseDay(startDate);
    const end = parseDay(endDate);
    if (!start || !end) {
      res.status(400);
      throw new Error("startDate and endDate are required together, in YYYY-MM-DD format");
    }
    if (end.isBefore(start, "day")) {
      res.status(400);
      throw new Error("endDate must be on or after startDate");
    }
    if (end.diff(start, "day") + 1 > MAX_RANGE_DAYS) {
      res.status(400);
      throw new Error(`date range must not exceed ${MAX_RANGE_DAYS} days`);
    }
    range = { start: start.startOf("day").toDate(), end: end.endOf("day").toDate() };
  }

  const now = dayjs();
  const today: DateRange = {
    start: now.startOf("day").toDate(),
    end: now.endOf("day").toDate(),
  };
  // Teachers only see sessions they taught themselves
  const teacherId = isAdmin ? undefined : _id;

  const groups = await getScopeGroups(role, _id);
  const groupIds = groups.map((g) => g._id);
  const groupsById = new Map<string, any>(groups.map((g) => [String(g._id), g]));

  const [studentStatus, rangeSessions, todaySessions, timetable, lowAttendance, runningCourses] =
    await Promise.all([
      getStudentStatus(groupIds, isAdmin),
      getRangeSessions(groupIds, range, teacherId),
      getRangeSessions(groupIds, today, teacherId),
      getTimetableEntries(groupIds, teacherId),
      getLowAttendanceStudents(groupIds, range, threshold, teacherId),
      getRunningCourses(groups, isAdmin, now.toDate()),
    ]);

  const entriesByDay = groupEntriesByDay(timetable);
  const rangeSessionsByKey = indexSessions(rangeSessions);
  const todaySessionsByKey = indexSessions(todaySessions);

  const classStats = buildClassStats(entriesByDay, groupsById, rangeSessionsByKey, range, now);
  const todaysClasses = buildTodaysClasses(entriesByDay, groupsById, todaySessionsByKey, now);

  // Attendance card and trend only use sessions whose course runs inside the range
  const scopedSessions = rangeSessions.filter((s) => {
    const group = groupsById.get(String(s.group));
    return !!group && courseRunsIn(group, range);
  });
  const attendance = buildAttendanceCard(scopedSessions, groupsById);
  const days = dayjs(range.end).startOf("day").diff(dayjs(range.start).startOf("day"), "day") + 1;
  const granularity = chooseGranularity(days);
  const attendanceTrend = buildAttendanceTrend(scopedSessions, range, granularity);

  const response = {
    generatedAt: new Date(),
    role,
    range: {
      startDate: dayjs(range.start).format("YYYY-MM-DD"),
      endDate: dayjs(range.end).format("YYYY-MM-DD"),
      days,
      granularity,
    },
    cards: {
      students: { total: studentStatus.total, active: studentStatus.active.count },
      classes: {
        inRange: classStats.inRange,
        marked: classStats.marked,
        elapsed: classStats.elapsed,
        unmarkedElapsed: classStats.unmarkedElapsed,
        today: todaysClasses.classes.length,
      },
      attendance,
      runningCourses: {
        count: runningCourses.courses.length,
        activeGroups: groups.length,
      },
    },
    attendanceTrend,
    studentStatus,
    todaysClasses,
    lowAttendance: { threshold, ...lowAttendance },
    runningCourses,
  };

  res.json(new APIResponse(200, response));
});

export { getDashboard };
