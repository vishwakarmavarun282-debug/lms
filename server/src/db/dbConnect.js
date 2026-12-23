/*

Whenever you're connecting to a DB , 2 things to remember:
1. DB connections may not always go through , there's always a chance of errors in the DB : Always wrap your DB connections with either a 'try catch' or 'promises'.

2. DB is always in another continent: it'll take some time to connect , always want to 'async-await' your requests/promise.

*/

import mongoose from "mongoose";
import { DB_NAME } from "../constants.js";

// Connection configuration
const MAX_RETRIES = 3;
const RETRY_INTERVAL = 5000;

// Track connection status
let isConnected = false;
let isShuttingDown = false;

// Configure Mongoose
mongoose.set("strictQuery", true);

// Enable query debugging only in development
if (process.env.NODE_ENV === "development") {
  mongoose.set("debug", true);
}

// Monitor database connection events
mongoose.connection.on("connected", () => {
  console.log("MongoDB connected successfully");
  isConnected = true;
});

mongoose.connection.on("error", (error) => {
  console.error("MongoDB connection error:", error);
  isConnected = false;
});

mongoose.connection.on("disconnected", () => {
  console.log("MongoDB disconnected");
  isConnected = false;

  // Mongoose handles recovery of an established connection.
  // No additional connect() call is needed here.
});

// Main database connection function
const connectDB = async () => {
  if (!process.env.MONGODB_URL) {
    throw new Error("MONGODB_URL is not defined in environment variables");
  }

  const connectionURI = `${process.env.MONGODB_URL}/${DB_NAME}`;

  const connectionOptions = {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  };

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const connectionInstance = await mongoose.connect(
        connectionURI,
        connectionOptions
      );

      console.log(
        `Connected to DB Host: ${connectionInstance.connection.host}`
      );

      return connectionInstance;
    } catch (error) {
      console.error(
        `MongoDB connection attempt ${attempt} failed:`,
        error.message
      );

      if (attempt === MAX_RETRIES) {
        console.error(`Failed to connect after ${MAX_RETRIES} attempts.`);
        process.exit(1);
      }

      console.log(`Retrying connection in ${RETRY_INTERVAL / 1000} seconds...`);

      await new Promise((resolve) => setTimeout(resolve, RETRY_INTERVAL));
    }
  }
};

// Get current database connection status
export const getDBStatus = () => {
  return {
    isConnected,
    readyState: mongoose.connection.readyState,
    host: mongoose.connection.host,
    name: mongoose.connection.name,
  };
};

// Graceful application shutdown
const handleAppTermination = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} received. Closing MongoDB connection...`);

  try {
    await mongoose.connection.close();
    console.log("MongoDB connection closed successfully.");
    process.exit(0);
  } catch (error) {
    console.error("Error while closing MongoDB connection:", error);
    process.exit(1);
  }
};

// Handle application termination signals
process.once("SIGINT", () => handleAppTermination("SIGINT"));
process.once("SIGTERM", () => handleAppTermination("SIGTERM"));

export default connectDB;
