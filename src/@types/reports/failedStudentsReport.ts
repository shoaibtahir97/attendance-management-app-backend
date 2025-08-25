export interface FailedStudents {
  students: StudentsEntity[];
  courseId: string;
  courseName: string;
}
export interface StudentsEntity {
  studentId: string;
  firstName: string;
  lastName: string;
  repeatingSubjects: RepeatingSubjectsEntity[];
}
export interface RepeatingSubjectsEntity {
  subjectName: string;
  groupName: string;
  hasPassed: boolean;
  attendance: AttendanceEntity[];
  totalClasses: number;
  totalPresent: number;
}
export interface AttendanceEntity {
  _id: string;
  date: string;
  status: string;
}
