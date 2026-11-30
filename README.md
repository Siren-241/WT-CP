# HR Management Portal

A full-stack **HR & Factory Attendance Management Portal** for managing employees, departments, shifts, attendance, live employee tracking, leaves, holidays, system settings, and CSV/PDF reports.

---

## Tech Stack

- **Frontend**: React 18, Vite, React Router, Axios, Lucide Icons, `date-fns`
- **Backend**: Node.js, Express 5, JWT (`jsonwebtoken`), `bcryptjs`, CORS, Cookie Parser
- **Database**: PostgreSQL hosted and managed on **Supabase** (connected via `pg` using `DATABASE_URL` / `DIRECT_URL`)

---

## Project Structure

```text
EDI-Sem-5/
├── README.md
├── backend/    # Express REST API & Supabase PostgreSQL integration
└── frontend/   # React + Vite web dashboard
```

---

## How to Run

### 1. Backend
```bash
cd backend
npm install
```
Create `backend/.env` from `backend/.env.example` and add your Supabase `DATABASE_URL`, `DIRECT_URL`, and JWT secrets.

Optional database setup scripts:
```bash
npm run db:seed-master      # Seed default departments & shifts
npm run db:migrate          # Apply Phase 5 migration (holidays & employee_leaves)
npm run db:bootstrap-admin  # Create initial SUPER_ADMIN from BOOTSTRAP_ADMIN_* env vars
```

Start the backend server (runs on `http://localhost:8000`):
```bash
npm run dev     # Development (nodemon)
npm start       # Production
```

### 2. Frontend
```bash
cd frontend
npm install
```
Create `frontend/.env` from `frontend/.env.example`:
```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_USE_MOCKS=false
```

Start the frontend app (runs on `http://localhost:3000` and proxies `/api` to port `8000`):
```bash
npm run dev     # Development
npm run build   # Production build
npm run lint    # ESLint check
```

---

## API Routes & Function Mapping

Base URL: `http://localhost:8000/api/v1`

### Health
| Method | Route | Function | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/health` | Inline handler (`app.js`) | Check server health & uptime |

### Authentication (`/api/v1/auth`)
| Method | Route | Controller Function | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | `registerUser` | Register a new employee (`HR_MANAGER` / `SUPER_ADMIN`) |
| `POST` | `/api/v1/auth/login` | `loginUser` | Login and issue JWT access & refresh tokens |
| `POST` | `/api/v1/auth/refresh` | `refreshAccessToken` | Refresh expired access token |
| `POST` | `/api/v1/auth/refresh-token` | `refreshAccessToken` | Alias for refreshing access token |
| `GET` | `/api/v1/auth/me` | `getCurrentUser` | Get logged-in user's profile |
| `POST` | `/api/v1/auth/change-password` | `changeCurrentPassword` | Change current user's password |
| `POST` | `/api/v1/auth/logout` | `logoutUser` | Logout and clear session |

### Departments (`/api/v1/departments`)
| Method | Route | Controller Function | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/departments` | `getAllDepartments` | List all departments |
| `POST` | `/api/v1/departments` | `createDepartment` | Create a department |
| `GET` | `/api/v1/departments/:departmentCode` | `getDepartmentByCode` | Get department by code |
| `PUT` | `/api/v1/departments/:departmentCode` | `updateDepartment` | Update department details |
| `DELETE` | `/api/v1/departments/:departmentCode` | `deleteDepartment` | Delete a department |

### Shifts (`/api/v1/shifts`)
| Method | Route | Controller Function | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/shifts` | `getAllShifts` | List all shifts |
| `POST` | `/api/v1/shifts` | `createShift` | Create a shift |
| `GET` | `/api/v1/shifts/:id` | `getShiftById` | Get shift by ID |
| `PUT` | `/api/v1/shifts/:id` | `updateShift` | Update shift timings & buffers |
| `DELETE` | `/api/v1/shifts/:id` | `deleteShift` | Delete a shift |
| `POST` | `/api/v1/shifts/:id/assign` | `assignShiftEmployees` | Assign employees to a shift |

### Employees (`/api/v1/employees`)
| Method | Route | Controller Function | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/employees` | `getAllEmployees` | List employees (paginated & filterable) |
| `POST` | `/api/v1/employees` | `createEmployee` | Create a new employee |
| `GET` | `/api/v1/employees/:employeeCode` | `getEmployeeByCode` | Get employee details |
| `PUT` | `/api/v1/employees/:employeeCode` | `updateEmployee` | Update employee profile |
| `DELETE` | `/api/v1/employees/:employeeCode` | `deleteEmployee` | Delete/deactivate employee |

### Attendance & Leaves (`/api/v1/attendance`)
| Method | Route | Controller Function | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/attendance/recent` | `getRecentAttendance` | Get recent attendance sessions |
| `GET` | `/api/v1/attendance/live-status` | `getLiveAttendanceStatus` | Get live attendance status (`HR_MANAGER` / `SUPER_ADMIN`) |
| `GET` | `/api/v1/attendance/records` | `getAttendanceRecords` | Filter attendance records / export CSV (`HR_MANAGER` / `SUPER_ADMIN`) |
| `POST` | `/api/v1/attendance/ping` | `recordPings` | Record GPS / IP / Wi-Fi tracking pings |
| `POST` | `/api/v1/attendance/check-out` | `checkOut` | Check out from active attendance session |
| `POST` | `/api/v1/attendance/leaves` | `createLeave` | Record employee leave (`HR_MANAGER` / `SUPER_ADMIN`) |
| `POST` | `/api/v1/attendance/manual` | `recordManualAttendance` | Manually create attendance record (`HR_MANAGER` / `SUPER_ADMIN`) |
| `PUT` | `/api/v1/attendance/:sessionId` | `updateAttendanceSession` | Edit an attendance session (`HR_MANAGER` / `SUPER_ADMIN`) |

### Calendar, Settings & Export
| Method | Route | Controller / Handler | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/calendar/holidays` | `listHolidays` | List holidays (`HR_MANAGER` / `SUPER_ADMIN`) |
| `POST` | `/api/v1/calendar/holidays` | `createHoliday` | Add a holiday (`HR_MANAGER` / `SUPER_ADMIN`) |
| `GET` | `/api/v1/settings` | `getSystemSettings` | Get system settings (`SUPER_ADMIN`) |
| `PUT` | `/api/v1/settings` | `updateSystemSettings` | Update system settings (`SUPER_ADMIN`) |
| `GET` | `/api/v1/export/employees/csv` | Inline handler (`export.routes.js`) | Export employees list as CSV |
| `GET` | `/api/v1/export/employees/pdf` | Inline handler (`export.routes.js`) | Export employee report as PDF |

---

## Frontend Routes & Page Mapping

| Route | Page Component | Access | Purpose |
|---|---|---|---|
| `/login` | `LoginPage` | Public | Employee/HR/Admin login |
| `/unauthorized` | `UnauthorizedPage` | Public | Access denied page |
| `/404` | `NotFoundPage` | Public | Not found page |
| `/dashboard` | `DashboardPage` | `HR_MANAGER`, `SUPER_ADMIN` | Overview dashboard & live attendance |
| `/hr/employees` | `EmployeeListPage` | `HR_MANAGER`, `SUPER_ADMIN` | Employee directory |
| `/hr/employees/new` | `EmployeeCreatePage` | `HR_MANAGER`, `SUPER_ADMIN` | Create new employee |
| `/hr/employees/:id` | `EmployeeDetailPage` | `HR_MANAGER`, `SUPER_ADMIN` | View employee profile |
| `/hr/employees/:id/edit` | `EmployeeEditPage` | `HR_MANAGER`, `SUPER_ADMIN` | Edit employee profile |
| `/hr/departments` | `DepartmentListPage` | `HR_MANAGER`, `SUPER_ADMIN` | Manage departments |
| `/hr/departments/:id?` | `DepartmentFormPage` | `HR_MANAGER`, `SUPER_ADMIN` | Create or edit a department |
| `/hr/shifts` | `ShiftListPage` | `HR_MANAGER`, `SUPER_ADMIN` | Manage shifts |
| `/hr/shifts/:id/assign` | `ShiftAssignPage` | `HR_MANAGER`, `SUPER_ADMIN` | Assign employees to a shift |
| `/hr/export` | `AttendanceReportsPage` | `HR_MANAGER`, `SUPER_ADMIN` | Attendance reports & exports |
| `/admin/settings` | `SystemSettingsPage` | `SUPER_ADMIN` | Configure geofence, Wi-Fi, IP & attendance rules |
| `/admin/users` | `UserManagementPage` | `SUPER_ADMIN` | Manage portal users |
| `/admin/audit` | `AuditLogPage` | `SUPER_ADMIN` | View audit logs |
