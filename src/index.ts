require("dotenv").config();
import app from "./app.js";
import connectDB from "./db/index.js";

const PORT = process.env.PORT;

// Connect to Database
connectDB()
  .then((res) => {
    app.listen(PORT, () => {
      console.log(`App is running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.log(`MongoDB Connection FAILED:${err}`);
  });
