import {createLogger, format, transports} from "winston";
const { timestamp, json, colorize, combine } = format;

// Custom format for console logging with colors
const consoleLogFormat = format.combine(
  format.colorize(),
  format.printf(({ level, message, timestamp }) => {
    return `${level}: ${message} at ${timestamp}`;
  }),
);

// Create a Winston logger
const logger = createLogger({
  level: "info", //  Organizes severity (e.g., error, warn, info, http, debug) to filter what gets recorded.

  //  Outputs logs in clear formats like JSON, which is ideal for machine parsing and production monitoring.
  format: combine(colorize(), timestamp(), json()),

  // Multiple Transports: This is the segment where you mention how you want to use this transported information , you can : console log it, put it into a file,connect it to some database (extensions: winston mongodb or 3rd party heavy applications like datadog)
  transports: [
    new transports.Console({
      format: consoleLogFormat,
    }),
    new transports.File({ filename: "app.log" }),
  ],
});

export default logger;