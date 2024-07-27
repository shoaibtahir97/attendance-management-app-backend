import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

const app = express();
const limit = "16kb";
// CORS
app.use(
  cors({
    origin: process.env.CORS_ORIGIN,
  })
);

app.use(express.json({ limit })); //Configure JSON with a limit
app.use(express.urlencoded({ extended: true, limit })); //Passing data in url query params
app.use(express.static("public"));
app.use(cookieParser());

export default app;
