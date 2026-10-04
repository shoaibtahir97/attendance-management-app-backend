import { Document, Types } from "mongoose";

export interface ICourse extends Document {
  _id?: Types.ObjectId;
  name: string;
  intake: Date;
  type: "BSc" | "HND" | "NCC";
  duration: number;
  semesters: Semester[];
}

export interface Semester {
  year: number;
  semester: number;
  startDate: Date;
  endDate: Date;
  modules: Module[];
  breaks: null | Break[];
}

export interface Module {
  name: string;
  credits: number;
  moduleLead: string;
}

export interface Break {
  startDate: Date;
  endDate: Date;
  reason: string;
}
