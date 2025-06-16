import mongoose from "mongoose";

export const getMongoObjIds = (objIds: string[]) =>
  objIds.map((objId) => new mongoose.Types.ObjectId(objId));
