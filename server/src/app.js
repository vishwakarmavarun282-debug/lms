// This file sets up an Express web server piece by piece. Think of it as an assembly line where each app.use(...) adds one capability to the server.

import logger from "./utils/logger.js";
import morgan from "morgan"; // logs HTTP requests
import express from "express";
import cors from "cors"; // allows cross-origin requests
import cookieParser from "cookie-parser"; // reads cookies from requests
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import hpp from "hpp";
import healthRoute from "./routes/healthcheck.route.js";


const app = express();

// global rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 100, // 15 min
  limit: 100, // Limit each IP to 100 requests per `window` (here, per 15 minutes)
  message: "Too many requests from this IP, please try later",
});

// security middleware
app.use(helmet());
app.use(hpp());
app.use("/api", limiter);


// Basics of how a CORS application should be configured
// Sometimes these URLs or Course propagation takes 4-5 sec max , does'nt resolve immediately.
app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(",") || "http://localhost:5173",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"],
    allowedHeaders: [
      "Authorization", 
      "Content-Type",
      "X-Requested-With",
      "device-remember-token",
      "Access-Control-Allow-Origin",
      "Origin",
      "Accept",
    ],
  })
);

// healthcheck route
app.use("/health", healthRoute);


// basic configurations: body parser middleware
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));
app.use(cookieParser());

// routes config
// app.use("/api/v1/healthcheck", healthcheckRouter);
// app.use("/api/v1/users", userRouter);

const morganFormat = ":method :url :status :response-time ms";

//a small piece of middleware code to actually configure and manipulate information that comes up
app.use(
  morgan(morganFormat, {
    stream: {
      write: (message) => {
        const parts = message.trim().split(" ");
        const logObject = {
          method: parts[0],
          url: parts[1],
          status: parts[2],
          responseTime: parts[3],
        };
        logger.info(JSON.stringify(logObject));
      },
    },
  })
);
console.log("Testing the server config...");

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    status: "error",
    message: err.message || "Internal server error",
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
});

app.get("/", (req, res) => {
  res.send("Welcome to Vidyapeeth");
});

// This 404 handler should be always at bottom
app.use((req, res) => {
  res.status(404).json({
    status: "fail",
    message: "Route not found",
  });
});

export { app };
