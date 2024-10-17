require("dotenv").config();
import app from "./app.js";
import https from "https";
import connectDB from "./db/index.js";

const PORT = process.env.PORT;

const keepAlive = () => {
  setInterval(
    () => {
      https.get("https://attendance-management-app-backend-3kdw.onrender.com");
    },
    15 * 60 * 1000 //15 minutes interval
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
