import { Document, Types } from "mongoose";

export interface AttendanceReport {
  _id: string;
  date: string;
  group: Group;
  subject?: null;
  teacher?: null;
  startTime: string;
  endTime: string;
  records?: (RecordsEntity | null)[] | null;
  createdAt: string;
  updatedAt: string;
  __v: number;
}
export interface Group {
  _id: string;
  name: string;
}
export interface RecordsEntity {
  studentId?: null;
  status: string;
  _id: string;
}

export interface ChartData {
  present: number;
  absent: number;
  leave: number;
  weeklyAttendance: {
    [key: string]: {
      present: number;
      absent: number;
      leave: number;
    };
  };
}

export interface AttendanceDocument extends Document {
  date: Date;
  group: Types.ObjectId | { name: string };
  subject: Types.ObjectId | { name: string };
  teacher: { _id: Types.ObjectId; firstName: string; lastName: string };
  startTime: string;
  endTime: string;
  records: Record[];
}

export interface Record {
  studentId: { _id: Types.ObjectId; firstName: string; lastName: string };
  status: "present" | "absent" | "leave";
  reason?: string;
}
