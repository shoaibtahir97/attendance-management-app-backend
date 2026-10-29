import dayjs from "dayjs";
import { APIResponse } from "../utils/APIResponse";
import { asyncHandler } from "../utils/asyncHandler";
import {
  buildAttendance,
  buildTimetable,
  countActiveTeachers,
  getLowAttendanceStudents,
  getRunningCourses,
  getScopeGroups,
  getStudentStatus,
  getWeekRange,
  getWeekSessions,
} from "../utils/dashboard.helpers";

// @desc Get Dashboard (admin: system-wide, teacher: own groups and sessions)
// @route GET /api/v1/dashboard?weekStart=YYYY-MM-DD&threshold=75
// @access Private

const getDashboard = asyncHandler(async (req, res): Promise<any> => {
  const { _id, role } = req.user;
  const isAdmin = role === "admin";

  const { weekStart, threshold: thresholdQuery } = req.query;

  if (weekStart && !dayjs(String(weekStart)).isValid()) {
    res.status(400);
    throw new Error("weekStart must be a valid date");
  }
  const threshold = thresholdQuery === undefined ? 75 : Number(thresholdQuery);
  if (Number.isNaN(threshold) || threshold < 0 || threshold > 100) {
    res.status(400);
    throw new Error("threshold must be a number between 0 and 100");
  }

  const range = getWeekRange(weekStart ? dayjs(String(weekStart)).toDate() : undefined);
  // Teachers only see sessions they taught themselves
  const teacherId = isAdmin ? undefined : _id;

  const groups = await getScopeGroups(role, _id);
  const groupIds = groups.map((g) => g._id);

  const [studentStatus, sessions, lowAttendanceStudents, courses, activeTeachers] =
    await Promise.all([
      getStudentStatus(groupIds, isAdmin),
      getWeekSessions(groupIds, range, teacherId),
      getLowAttendanceStudents(groupIds, threshold, teacherId),
      getRunningCourses(groups, isAdmin),
      isAdmin ? countActiveTeachers() : Promise.resolve(null),
    ]);

  const attendance = buildAttendance(sessions, groups, range);
  const { timetable, classesThisWeek } = await buildTimetable(
    groupIds,
    range,
    sessions,
    teacherId
  );

  const response = {
    generatedAt: new Date(),
    role,
    weekRange: range,
    summary: {
      activeStudents:
        studentStatus.chart.find((s) => s.status === "active")?.count ?? 0,
      activeGroups: groups.length,
      runningCourses: courses.table.length,
      activeTeachers,
      classesThisWeek: classesThisWeek.table.length,
      sessionsMarkedThisWeek: classesThisWeek.table.filter((r) => r.marked).length,
      overallAttendancePct: attendance.overall.pct,
    },
    studentStatus,
    attendance: { ...attendance, lowAttendanceStudents, threshold },
    timetable,
    classesThisWeek,
    courses,
  };

  res.json(new APIResponse(200, response));
});

export { getDashboard };
