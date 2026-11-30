# Hr mangement portal

A full-stack **HR & Factory Attendance Management Portal** built with a React + Vite frontend and a Node.js + Express + PostgreSQL backend. It provides role-based access control (RBAC), employee and biometric management, shift scheduling, department configuration, hardware terminal integration, live attendance monitoring, leave & holiday management, system settings, and CSV/PDF reporting.

---

## Table of Contents

- [Technologies Used](#technologies-used)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Backend Setup](#backend-setup)
  - [Frontend Setup](#frontend-setup)
- [Environment Variables](#environment-variables)
- [Database & Scripts](#database--scripts)
- [API Reference](#api-reference)
  - [Health Check](#health-check)
  - [Authentication (`/api/v1/auth`)](#authentication-apiv1auth)
  - [Departments (`/api/v1/departments`)](#departments-apiv1departments)
  - [Shifts (`/api/v1/shifts`)](#shifts-apiv1shifts)
  - [System Settings (`/api/v1/settings`)](#system-settings-apiv1settings)
  - [Employees & Biometrics (`/api/v1/employees`)](#employees--biometrics-apiv1employees)
  - [Hardware Terminals (`/api/v1/hardware`)](#hardware-terminals-apiv1hardware)
  - [Attendance & Reporting (`/api/v1/attendance`)](#attendance--reporting-apiv1attendance)
  - [Calendar & Holidays (`/api/v1/calendar`)](#calendar--holidays-apiv1calendar)
  - [Data Export (`/api/v1/export`)](#data-export-apiv1export)
- [Backend Functions & Modules](#backend-functions--modules)
- [Frontend Architecture & Functions](#frontend-architecture--functions)

---

## Technologies Used

### Backend
- **Runtime & Framework**: Node.js (ESM), Express (`^5.3.0`)
- **Database**: PostgreSQL via `pg` (`^8.23.1`) connection pool
- **Authentication & Security**: JSON Web Tokens (`jsonwebtoken` `^9.0.3`), `bcryptjs` (`^3.0.3`), `cookie-parser` (`^1.4.7`), `cors` (`^2.8.6`)
- **File Uploads**: `multer` (`^2.5.0`) with in-memory storage (JPEG, PNG, WebP up to 5 MB)
- **Configuration & Dev**: `dotenv` (`^18.0.8`), `nodemon` (`^3.1.14`)

### Frontend
- **UI & Build**: React (`^18.3.1`), React DOM (`^18.3.1`), Vite (`^5.3.4`), `@vitejs/plugin-react` (`^4.3.1`)
- **Routing**: `react-router-dom` (`^6.24.1`)
- **HTTP Client**: `axios` (`^1.7.2`) with JWT request/response interceptors and optional mock adapter
- **Icons & Dates**: `lucide-react` (`^1.60.0`), `date-fns` (`^3.6.0`)
- **Linting**: ESLint (`^8.57.0`), `eslint-plugin-react`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`

---

## Project Structure

```text
EDI-Sem-5/
├── README.md
├── backend/
│   ├── .env.example
│   ├── API_Contract.md
│   ├── IMPLEMENTED_APIS.md
│   ├── Makefile
│   ├── package.json
│   └── src/
│       ├── app.js                 # Express app, CORS, parsers, health check, route mounting
│       ├── constant.js            # Roles, salary types, session sources, attendance/tracking states
│       ├── index.js               # Server entry point & DB connection bootstrap
│       ├── controllers/           # Request handlers for all modules
│       ├── db/                    # PostgreSQL pool, migrations, and seed scripts
│       ├── middlewares/           # JWT auth, role guard, hardware token auth, multer upload, error handler
│       ├── models/                # Data-access classes (SQL queries & token/password helpers)
│       ├── routes/                # Express routers mounted under /api/v1/*
│       └── utils/                 # ApiError, ApiResponse, asyncHandler, attendance & biometric helpers
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js             # Path aliases (@api, @auth, @components, etc.) & /api proxy to :8000
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── api/                   # Axios instance, service modules, and mock adapter/data
        ├── auth/                  # AuthProvider, authReducer, tokenUtils, useAuth
        ├── components/            # Common UI, feedback modals/toasts, forms, layout, and tables
        ├── config/                # env, factoryConfig, permissions, roles
        ├── context/               # AttendanceSystemContext, NotificationContext, ThemeContext
        ├── hooks/                 # useClickOutside, useDebounce, useFetch, usePagination, usePermission
        ├── pages/                 # Auth, Shared, HR, and Admin pages
        ├── router/                # AppRouter, routes, GuestRoute, ProtectedRoute, RoleGuard
        ├── styles/                # Global styles and CSS variables
        └── utils/                 # classNames, downloadFile, errorHandler, formatCurrency, formatDate
```

---

## Getting Started

### Prerequisites
- Node.js (v18+ recommended)
- PostgreSQL database instance

### Backend Setup
```bash
cd backend
npm install
cp .env.example .env
```
Configure `.env` (see [Environment Variables](#environment-variables)), then initialize the database and start the server:
```bash
npm run db:seed-master
npm run db:migrate
npm run db:bootstrap-admin
npm run dev
```
The backend server runs on `http://localhost:8000` by default, with API routes mounted at `http://localhost:8000/api/v1`.

### Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
The frontend dev server runs on `http://localhost:3000` and proxies `/api` requests to `http://localhost:8000` (configured in `frontend/vite.config.js`).

---

## Environment Variables

### Backend (`backend/.env`)
| Variable | Description | Default / Example |
|---|---|---|
| `PORT` | Express server port | `8000` |
| `DATABASE_URL` | PostgreSQL connection string (SSL enabled with `rejectUnauthorized: false`) | — |
| `DIRECT_URL` | Direct PostgreSQL URL | — |
| `CORS_ORIGIN` | Allowed CORS origins (`*` or comma-separated list) | `*` |
| `ACCESS_TOKEN_SECRET` | JWT signing secret for access tokens | — |
| `ACCESS_TOKEN_EXPIRY` | Access token lifetime | `1d` |
| `REFRESH_TOKEN_SECRET` | JWT signing secret for refresh tokens | — |
| `REFRESH_TOKEN_EXPIRY` | Refresh token lifetime | `10d` |
| `HARDWARE_SECRET_TOKEN` | Secret required in `X-Hardware-Token` header for hardware endpoints | — |
| `BOOTSTRAP_ADMIN_EMPLOYEE_CODE` | Initial `SUPER_ADMIN` employee code (for `db:bootstrap-admin`) | — |
| `BOOTSTRAP_ADMIN_FIRST_NAME` | Initial admin first name | — |
| `BOOTSTRAP_ADMIN_LAST_NAME` | Initial admin last name | — |
| `BOOTSTRAP_ADMIN_EMAIL` | Initial admin email | — |
| `BOOTSTRAP_ADMIN_PASSWORD` | Initial admin password (minimum 12 characters) | — |
| `BOOTSTRAP_ADMIN_DEPARTMENT_CODE` | Optional department code (defaults to first in DB) | — |
| `BOOTSTRAP_ADMIN_SHIFT_ID` | Optional shift UUID (defaults to first in DB) | — |

### Frontend (`frontend/.env`)
| Variable | Description | Example |
|---|---|---|
| `VITE_API_BASE_URL` | Required base URL for API requests | `http://localhost:8000/api/v1` |
| `VITE_USE_MOCKS` | Enable mock API adapter (`true` / `false`) | `false` |
| `VITE_APP_NAME` | Optional application title | `HR Dashboard` |
| `VITE_TOKEN_KEY` | Optional `localStorage` key for access token | `hr_access_token` |
| `VITE_REFRESH_TOKEN_KEY` | Optional `localStorage` key for refresh token | `hr_refresh_token` |

---

## Database & Scripts

### Backend NPM Scripts (`backend/package.json`)
- `npm start` — Run production server (`node src/index.js`)
- `npm run dev` — Run development server with `nodemon`
- `npm run db:migrate` — Apply `backend/src/db/migrations/20261129_phase5.sql` (creates `holidays`, `leave_type_enum`, `employee_leaves`, indexes, and migrates `factory_holidays` if present)
- `npm run db:seed-master` — Seed default departments (`HR001`, `IT001`, `FA001`) and shifts (`Morning Shift`, `Evening Shift`, `Night Shift`)
- `npm run db:bootstrap-admin` — Create a one-time `SUPER_ADMIN` account from `BOOTSTRAP_ADMIN_*` environment variables (only if no `SUPER_ADMIN` exists)

### Frontend NPM Scripts (`frontend/package.json`)
- `npm run dev` — Start Vite dev server on port `3000`
- `npm run build` — Build production bundle
- `npm run preview` — Preview production build
- `npm run lint` — Run ESLint with `--max-warnings 0`

---

## API Reference

Base URL: `/api/v1`  
Protected endpoints require `Authorization: Bearer <ACCESS_TOKEN>` (or `token` cookie).

### Health Check
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/health` | Public | Returns server uptime and current ISO timestamp |

### Authentication (`/api/v1/auth`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | `SUPER_ADMIN`, `HR_MANAGER` | Register a new employee (only `SUPER_ADMIN` can create another `SUPER_ADMIN`) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate with employee code/email and password; returns JWT access & refresh tokens |
| `POST` | `/api/v1/auth/refresh` | Public | Issue a new access token using a refresh token |
| `POST` | `/api/v1/auth/refresh-token` | Public | Alias for `/refresh` |
| `GET` | `/api/v1/auth/me` | Authenticated | Get current logged-in user profile with department and shift info |
| `POST` | `/api/v1/auth/change-password` | Authenticated | Update current user's password |
| `POST` | `/api/v1/auth/logout` | Authenticated | Clear authentication session |

### Departments (`/api/v1/departments`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/departments` | Authenticated | List all departments |
| `POST` | `/api/v1/departments` | `SUPER_ADMIN`, `HR_MANAGER` | Create a department |
| `GET` | `/api/v1/departments/:departmentCode` | Authenticated | Get department details by code |
| `PUT` | `/api/v1/departments/:departmentCode` | `SUPER_ADMIN`, `HR_MANAGER` | Update department name or mobile attendance flag |
| `DELETE` | `/api/v1/departments/:departmentCode` | `SUPER_ADMIN`, `HR_MANAGER` | Delete a department (blocked if employees are assigned) |

### Shifts (`/api/v1/shifts`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/shifts` | Authenticated | List all shifts |
| `POST` | `/api/v1/shifts` | `SUPER_ADMIN`, `HR_MANAGER` | Create a shift |
| `GET` | `/api/v1/shifts/:id` | Authenticated | Get shift by ID |
| `PUT` | `/api/v1/shifts/:id` | `SUPER_ADMIN`, `HR_MANAGER` | Update shift timings, durations, grace period, or OT buffer |
| `DELETE` | `/api/v1/shifts/:id` | `SUPER_ADMIN`, `HR_MANAGER` | Delete a shift (blocked if employees are assigned) |
| `POST` | `/api/v1/shifts/:id/assign` | `SUPER_ADMIN`, `HR_MANAGER` | Bulk-assign employees to a shift |

### System Settings (`/api/v1/settings`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/settings` | `SUPER_ADMIN` | Retrieve global system settings (geofence, Wi-Fi BSSIDs, IP subnets, thresholds) |
| `PUT` | `/api/v1/settings` | `SUPER_ADMIN` | Update global system settings |

### Employees & Biometrics (`/api/v1/employees`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/employees` | Authenticated | List employees with pagination and filters (`departmentCode`, `isActive`, `hardwareAssigned`, etc.) |
| `POST` | `/api/v1/employees` | `SUPER_ADMIN`, `HR_MANAGER` | Create a new employee record |
| `GET` | `/api/v1/employees/:employeeCode` | Authenticated | Get employee profile by employee code |
| `PUT` | `/api/v1/employees/:employeeCode` | `SUPER_ADMIN`, `HR_MANAGER` | Update employee profile |
| `DELETE` | `/api/v1/employees/:employeeCode` | `SUPER_ADMIN`, `HR_MANAGER` | Delete/deactivate employee |
| `POST` | `/api/v1/employees/:employeeCode/biometrics` | `SUPER_ADMIN`, `HR_MANAGER` | Upload face image (`image` multipart field, max 5 MB) and store biometric vector |
| `DELETE` | `/api/v1/employees/:employeeCode/biometrics` | `SUPER_ADMIN`, `HR_MANAGER` | Delete stored biometric vector for an employee |

### Hardware Terminals (`/api/v1/hardware`)
All hardware routes require the `X-Hardware-Token` header matching `HARDWARE_SECRET_TOKEN`.
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/v1/hardware/biometric-punch` | Hardware Token | Record a hardware biometric punch-in or punch-out |
| `POST` | `/api/v1/hardware/heartbeat` | Hardware Token | Record hardware device health/heartbeat |

### Attendance & Reporting (`/api/v1/attendance`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/attendance/recent` | Authenticated | Get recent attendance sessions |
| `GET` | `/api/v1/attendance/live-status` | `SUPER_ADMIN`, `HR_MANAGER` | Get live attendance status across employees |
| `GET` | `/api/v1/attendance/records` | `SUPER_ADMIN`, `HR_MANAGER` | Query attendance records (supports `format=csv` export) |
| `POST` | `/api/v1/attendance/verify-face` | Authenticated | Face verification check-in (`image` multipart field) |
| `POST` | `/api/v1/attendance/ping` | Authenticated | Submit high-frequency tracking pings (IP, Wi-Fi BSSID, GPS coordinates, tracking state) |
| `POST` | `/api/v1/attendance/check-out` | Authenticated | Check out of an active attendance session |
| `POST` | `/api/v1/attendance/leaves` | `SUPER_ADMIN`, `HR_MANAGER` | Create an employee leave record (`SICK`, `ANNUAL`, `CASUAL`, `UNPAID`) |
| `POST` | `/api/v1/attendance/manual` | `SUPER_ADMIN`, `HR_MANAGER` | Manually record an attendance session |
| `PUT` | `/api/v1/attendance/:sessionId` | `SUPER_ADMIN`, `HR_MANAGER` | Update an existing attendance session |

### Calendar & Holidays (`/api/v1/calendar`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/calendar/holidays` | `SUPER_ADMIN`, `HR_MANAGER` | List all configured holidays |
| `POST` | `/api/v1/calendar/holidays` | `SUPER_ADMIN`, `HR_MANAGER` | Create a holiday entry |

### Data Export (`/api/v1/export`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/export/employees/csv` | Authenticated | Download employees list as `employees.csv` |
| `GET` | `/api/v1/export/employees/pdf` | Authenticated | Download formatted employee report as `employees.pdf` |

---

## Backend Functions & Modules

### Constants (`backend/src/constant.js`)
- `USER_ROLES`: `SUPER_ADMIN`, `HR_MANAGER`, `SUPERVISOR`, `EMPLOYEE`
- `SALARY_TYPES`: `MONTHLY`, `HOURLY`
- `SESSION_SOURCES`: `WEB`, `MOBILE`, `HARDWARE`
- `ATTENDANCE_STATUS`: `PRESENT`, `HALF_DAY`, `ABSENT`, `ON_LEAVE`, `IN_PROGRESS`, `REQUIRES_HR_REVIEW`
- `TRACKING_STATES`: `WORKING`, `MOVING_AROUND`, `BOUNDARY_CASE`, `LEFT_WORK`
- `COOKIE_OPTIONS`: `httpOnly`, `secure` (in production), `sameSite: "strict"`

### Controllers (`backend/src/controllers/`)
- **`auth.controller.js`**: `registerUser`, `loginUser`, `refreshAccessToken`, `changeCurrentPassword`, `logoutUser`, `getCurrentUser`
- **`department.controller.js`**: `createDepartment`, `getAllDepartments`, `getDepartmentByCode`, `updateDepartment`, `deleteDepartment`
- **`shift.controller.js`**: `createShift`, `getAllShifts`, `getShiftById`, `updateShift`, `deleteShift`, `assignShiftEmployees`
- **`settings.controller.js`**: `getSystemSettings`, `updateSystemSettings`
- **`employee.controller.js`**: `createEmployee`, `getAllEmployees`, `getEmployeeByCode`, `updateEmployee`, `uploadEmployeeBiometrics`, `deleteEmployeeBiometrics`, `deleteEmployee`
- **`hardware.controller.js`**: `recordBiometricPunch`, `recordHeartbeat`
- **`attendance.controller.js`**: `verifyFace`, `recordPings`, `checkOut`, `getRecentAttendance`, `recordManualAttendance`, `updateAttendanceSession`
- **`reporting.controller.js`**: `getLiveAttendanceStatus`, `getAttendanceRecords`, `listHolidays`, `createHoliday`, `createLeave`

### Models (`backend/src/models/`)
- **`EmployeeModel`** (`employee.model.js`): `findByEmployeeCode`, `findByEmail`, `create`, `updatePassword`, `comparePassword`, `generateAccessToken`, `generateRefreshToken`, `verifyAccessToken`, `verifyRefreshToken`, `findAll`, `findByCode`, `update`, `updateBiometrics`, `deleteBiometrics`, `compareBiometrics`, `findBestBiometricMatch`
- **`UserModel`** (`user.model.js`): `findByEmployeeCode`, `findByEmail`, `create`, `updatePassword`, `comparePassword`, `generateAccessToken`, `generateRefreshToken`, `verifyAccessToken`, `verifyRefreshToken`
- **`DepartmentModel`** (`department.model.js`): `findByCode`, `findAll`, `create`, `update`, `countAssignedEmployees`, `delete`
- **`ShiftModel`** (`shift.model.js`): `findById`, `findByName`, `findAll`, `create`, `update`, `countAssignedEmployees`, `delete`
- **`SettingsModel`** (`settings.model.js`): `getSettings`, `updateSettings`
- **`AttendanceModel`** (`attendance.model.js`): `findActiveSessionByEmployee`, `findOpenSessionWithinHours`, `findRecentPunchSession`, `createSession`, `updateSessionCheckOut`, `findById`, `insertPings`, `insertPingsWithState`

### Middlewares (`backend/src/middlewares/`)
- **`auth.middleware.js`**: `verifyJWT` (validates Bearer token or cookie and loads active employee), `authorizeRoles(...roles)` (RBAC guard)
- **`hardwareAuth.middleware.js`**: `verifyHardwareToken` (validates `X-Hardware-Token` header)
- **`upload.middleware.js`**: `upload` (Multer memory storage, JPEG/PNG/WebP filter, 5 MB limit)
- **`error.middleware.js`**: `errorHandler` (normalizes errors into standard JSON error responses)

### Utilities (`backend/src/utils/`)
- **`ApiError.js`**: Custom error class (`ApiError`) with HTTP status code and error list
- **`ApiResponse.js`**: Standardized response wrapper (`ApiResponse`)
- **`asyncHandler.js`**: Express async route wrapper (`asyncHandler`)
- **`attendance.js`**: `truncateEarlyArrival`, `calculateShiftAttendance`, `isIpAllowed`, `isWifiAllowed`, `calculateDistanceMeters`, `isWithinGeofence`
- **`biometrics.js`**: `extractBiometricVector`, `vectorToPgString`, `calculateCosineSimilarity`

---

## Frontend Architecture & Functions

### Pages & Routing (`frontend/src/router/` & `frontend/src/pages/`)
Route guards (`GuestRoute`, `ProtectedRoute`, `RoleGuard`) enforce authentication and role permissions (`HR_MANAGER`, `SUPER_ADMIN`):
- **Public / Auth**: `/login` (`LoginPage`), `/unauthorized` (`UnauthorizedPage`), `/404` (`NotFoundPage`)
- **Shared**: `/dashboard` (`DashboardPage`)
- **HR Module (`/hr`)**:
  - `/hr/employees` (`EmployeeListPage`), `/hr/employees/new` (`EmployeeCreatePage`), `/hr/employees/:id` (`EmployeeDetailPage`), `/hr/employees/:id/edit` (`EmployeeEditPage`)
  - `/hr/departments` (`DepartmentListPage`), `/hr/departments/:id?` (`DepartmentFormPage`)
  - `/hr/shifts` (`ShiftListPage`), `/hr/shifts/:id/assign` (`ShiftAssignPage`)
  - `/hr/export` (`AttendanceReportsPage`)
- **Admin Module (`/admin`, `SUPER_ADMIN` only)**:
  - `/admin/settings` (`SystemSettingsPage`), `/admin/users` (`UserManagementPage`), `/admin/audit` (`AuditLogPage`)

### API Services (`frontend/src/api/`)
- **`axiosInstance.js`**: Shared Axios client with Bearer token injection, 401 refresh-token queue, `registerAuthCallbacks`, and optional `mockAdapter`
- **`authService.js`**: `login`, `logout`, `refreshToken`, `getCurrentUser`, `changePassword`
- **`employeeService.js`**: `getEmployees`, `getEmployee`, `createEmployee`, `updateEmployee`, `deleteEmployee`
- **`departmentService.js`**: `getDepartments`, `getDepartment`, `createDepartment`, `updateDepartment`, `deleteDepartment`
- **`shiftService.js`**: `getShifts`, `getShift`, `createShift`, `assignShift`, `updateShift`, `deleteShift`
- **`attendanceService.js`**: `getRecentAttendance`, `getLiveStatus`, `getRecords`, `exportRecordsCSV`, `createLeave`, `verifyFace`, `recordPing`, `checkOut`, `recordManual`, `updateSession`
- **`calendarService.js`**: `getHolidays`, `createHoliday`
- **`exportService.js`**: `exportEmployeesCSV`, `exportEmployeesPDF`
- **`settingsService.js`**: `getSettings`, `updateSettings`

### Contexts, Auth, Hooks & Utilities
- **Auth (`frontend/src/auth/`)**: `AuthProvider`, `authReducer` (`AUTH_ACTIONS`, `initialAuthState`), `useAuth`, and `tokenUtils` (`decodeToken`, `isTokenExpired`, `extractRole`, `extractUser`, `getStoredToken`, `setStoredToken`, `getStoredRefreshToken`, `setStoredRefreshToken`, `clearStoredTokens`)
- **Contexts (`frontend/src/context/`)**: `AttendanceSystemProvider` / `useAttendanceSystem`, `NotificationProvider` / `useNotification`, `ThemeProvider` / `useTheme`
- **Hooks (`frontend/src/hooks/`)**: `useClickOutside`, `useDebounce`, `useFetch`, `usePagination`, `usePermission`
- **Config (`frontend/src/config/`)**: `ENV`, `ROLES` (`HR_MANAGER`, `SUPER_ADMIN`), `PERMISSIONS` & `hasPermission`, `factoryConfig`
- **Utilities (`frontend/src/utils/`)**: `cn`, `downloadFile`, `parseApiError`, `formatINR`, `formatDate`, `formatDateTime`, `formatTime`
- **Components (`frontend/src/components/`)**: `Avatar`, `Badge`, `Card`, `StatCard`, `ConfirmDialog`, `Modal`, `Spinner`, `Toast`, `FormActions`, `FormInput`, `FormSelect`, `AppShell`, `Navbar`, `UserMenu`, `Sidebar`, `SidebarItem`, `DataTable`, `TablePagination`
