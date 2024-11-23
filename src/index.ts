require("dotenv").config();
import https from "https";
import app from "./app.js";
import connectDB from "./db/index.js";

const PORT = process.env.PORT;

const keepAlive = () => {
  setInterval(
    () => {
      https.get("https://attendance-management-app-backend-3kdw.onrender.com");
    },
    5 * 60 * 1000 //5 minutes interval
  );
};

// Connect to Database
connectDB()
  .then((res) => {
    app.listen(PORT, () => {
      console.log(`App is running on http://localhost:${PORT}`);
      // keepAlive();
    });
  })
  .catch((err) => {
    console.log(`MongoDB Connection FAILED:${err}`);
  });
