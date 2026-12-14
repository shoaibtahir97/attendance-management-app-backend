export interface WeekRange {
  start: Date;
  end: Date;
}

export interface AttendanceCounts {
  present: number;
  absent: number;
  leave: number;
  pct: number;
}

export interface DashboardTimetableRow {
  group: { _id: string; name: string };
  subject: { _id: string; name: string };
  teacher: { _id: string; firstName: string; lastName: string };
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  room?: string;
  date: string;
  marked: boolean;
  attendancePct: number | null;
}
