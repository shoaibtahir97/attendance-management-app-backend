import dotenv from "dotenv";
import { connectDB } from "./db";

dotenv.config();

// Connecting Database
connectDB();
