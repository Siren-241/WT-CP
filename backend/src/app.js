import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { errorHandler } from "./middlewares/error.middleware.js";
import { ApiError } from "./utils/ApiError.js";
import { ApiResponse } from "./utils/ApiResponse.js";

const app = express();

// Global Middlewares
const corsOrigin = process.env.CORS_ORIGIN;
app.use(
  cors({
    origin: !corsOrigin || corsOrigin === "*" ? true : corsOrigin.split(","),
    credentials: true,
  })
);

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));
app.use(cookieParser());

// Health Check
app.get("/api/v1/health", (req, res) => {
  return res.status(200).json(
    new ApiResponse(
      200,
      {
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
      },
      "Server is healthy and running"
    )
  );
});

// Routes Import
import authRouter from "./routes/auth.routes.js";
import departmentRouter from "./routes/department.routes.js";
import shiftRouter from "./routes/shift.routes.js";
import settingsRouter from "./routes/settings.routes.js";
import employeeRouter from "./routes/employee.routes.js";
import hardwareRouter from "./routes/hardware.routes.js";
import attendanceRouter from "./routes/attendance.routes.js";
import calendarRouter from "./routes/calendar.routes.js";
import exportRouter from "./routes/export.routes.js";
import payrollRouter from "./routes/payroll.routes.js";
import webauthnRouter from "./routes/webauthn.routes.js";

// Routes Declaration
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/departments", departmentRouter);
app.use("/api/v1/shifts", shiftRouter);
app.use("/api/v1/settings", settingsRouter);
app.use("/api/v1/employees", employeeRouter);
app.use("/api/v1/hardware", hardwareRouter);
app.use("/api/v1/attendance", attendanceRouter);
app.use("/api/v1/calendar", calendarRouter);
app.use("/api/v1/export", exportRouter);
app.use("/api/v1/payroll", payrollRouter);
app.use("/api/v1/webauthn", webauthnRouter);

// 404 Route Handler
app.use((req, res, next) => {
  next(new ApiError(404, `Resource not found on ${req.originalUrl}`));
});

// Centralized Error Middleware
app.use(errorHandler);

export { app };
