import mongoose from "mongoose";
import { DB_NAME } from "../constants";

export async function connectDB() {
  const connectionInstance = await mongoose.connect(
    `${process.env.MONGO_URI}/${DB_NAME}`
  );
  console.log(
    `\n MongoDB connected: !! DB HOST: ${connectionInstance.connection.host}`
  );
  try {
  } catch (err) {
    console.log(`${DB_NAME} Connected error: ${err}`);
    process.exit(1);
  }
}
