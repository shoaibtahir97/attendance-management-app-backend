export interface DateRange {
  start: Date;
  end: Date;
}

export type TrendGranularity = "day" | "week" | "month";

export interface AttendanceCounts {
  present: number;
  absent: number;
  leave: number;
  total: number;
  pct: number | null;
}

// Slim attendance session (records already reduced to counts)
export interface RangeSession {
  date: Date;
  group: any;
  subject: any;
  startTime: string;
  present: number;
  absent: number;
  leave: number;
  total: number;
}

export interface TimetableEntryRow {
  group: { _id: any; name: string };
  subject: { _id: any; name: string };
  teacher: { _id: any; firstName: string; lastName: string };
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  room?: string;
}

export type TodayClassStatus =
  | "marked"
  | "in_progress"
  | "upcoming"
  | "overdue"
  | "time_not_set";

export interface TodayClassRow extends TimetableEntryRow {
  status: TodayClassStatus;
  registerTaken: boolean;
  attendancePct: number | null;
  startsInMinutes: number | null;
}
