export interface StudentReportData {
  studentName: string;
  email: string;
  courseName: string;
  group: string;
  status: boolean;
  nationality: string;
  admissionDate: string;
  currentYear: number;
  currentSemester: number;
  attendance?: AttendanceEntity[] | null;
  notes?: NotesEntity[] | null;
}
export interface AttendanceEntity {
  _id: Id;
  subjects?: SubjectsEntity[] | null;
}
export interface Id {
  year: number;
  semester: number;
  startDate: string;
  endDate: string;
}
export interface SubjectsEntity {
  totalAttendance: number;
  totalPresent: number;
  statusList: StatusListEntity[] | null;
  subject: string;
}
export interface StatusListEntity {
  date: string;
  status: string;
}
export interface NotesEntity {
  _id: string;
  note: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  attachment?: string | null;
  noteAttachment?: string | null;
}
