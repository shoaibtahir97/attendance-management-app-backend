export interface ITimeTable {
  _id: string;
  group: Group;
  __v: number;
  createdAt: string;
  entries: EntriesEntity[] | null;
  updatedAt: string;
}
export interface Group {
  _id: string;
  course: Course;
  name: string;
}
export interface Course {
  name: string;
  semesters?: SemestersEntity[] | null;
}
export interface SemestersEntity {
  year: number;
  semester: number;
  startDate: Date;
  endDate: Date;
  modules: ModulesEntity[] | null;
  breaks: (BreaksEntity | null)[] | null;
  _id: string;
}
export interface ModulesEntity {
  name: string;
  credits: number;
  moduleLead: string;
  _id: string;
}
export interface BreaksEntity {
  startDate: string;
  endDate: string;
  reason: string;
  _id: string;
}
export interface EntriesEntity {
  dayOfWeek: string;
  subject: Subject;
  teacher: Teacher;
  startTime: string;
  endTime: string;
  room: string;
  _id: string;
}
export interface Subject {
  _id: string;
  name: string;
}
export interface Teacher {
  _id: string;
  firstName: string;
  lastName: string;
}
