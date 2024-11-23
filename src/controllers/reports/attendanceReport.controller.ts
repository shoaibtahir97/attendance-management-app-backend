import mongoose from "mongoose";
import { asyncHandler } from "../../utils/asyncHandler";

const getAttendanceReport = asyncHandler(
  async (req, res, next): Promise<any> => {
    const { studentId, groupId, courseId, subjectId, startDate, endDate } =
      req.query;
    const matchStage: any = {
      ...(groupId && {
        groupId: new mongoose.Types.ObjectId(groupId as string),
      }),
      (courseId: new mongoose.Types.ObjectId(course))
    };
  }
);

export { getAttendanceReport };
