export interface ICourseReport {
  courseName: string;
  groups: GroupsEntity[];
}
export interface GroupsEntity {
  groupId: string;
  groupName: string;
  semesterInfo: SemesterInfoEntity[] | null;
}
export interface SemesterInfoEntity {
  semester: number;
  year: number;
  startDate: string;
  endDate: string;
  students: StudentsEntity[] | null;
  breaks: BreaksEntity[] | null;
}
export interface StudentsEntity {
  studentId: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  attendance: AttendanceEntity[] | null;
  isFailed: boolean;
}
export interface AttendanceEntity {
  totalAttendance: number;
  totalPresent: number;
  statusList: StatusListEntity[] | null;
  subjectName: string;
  subjectCode: string;
}
export interface StatusListEntity {
  date: string;
  status: string;
}
export interface BreaksEntity {
  startDate: string;
  endDate: string;
  reason: string;
  _id: string;
}
