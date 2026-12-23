// server startup/database connection logic
import { configDotenv } from "dotenv";
import { app } from "./app.js";
import connectDB from "./db/dbConnect.js";

configDotenv({
  path: "./.env",
});

const PORT = process.env.PORT || 8001; // Process dot env is a global object that provides access to environment variables in Node.js.


connectDB()
  .then(() => {
    // The 'app.listen()' Binds the application to port and logs a confirmation message to the console once the server is successfully running.
    app.listen(PORT, () => {
      console.log(`Server is running at http://localhost:${PORT} in ${process.env.NODE_ENV} mode`);
    });
  })
  .catch((err) => {
    console.log("MongoDB connection error ❌ :( ", err);
  });
