export interface GroupReportData {
  _id: string;
  groupName: string;
  courseName: string;
  cohort: string;
  semesterInfo: SemesterInfoEntity[];
}
export interface SemesterInfoEntity {
  semester: number;
  year: number;
  startDate: Date;
  endDate: Date;
  breaks: BreaksEntity[] | null;
  students: StudentsEntity[] | null;
}

export interface BreaksEntity {
  startDate: Date;
  endDate: Date;
  reason: string;
}

export interface StudentsEntity {
  studentId: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  attendance: AttendanceEntity[] | null;
}
export interface AttendanceEntity {
  totalAttendance: number;
  totalPresent: number;
  statusList: StatusListEntity[] | null;
  subjectName: string;
  subjectCode: string;
}
export interface StatusListEntity {
  date: Date;
  status: string;
}
