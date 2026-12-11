# Employee Portal (`frontend-emp/`) Roadmap

## Phase 0 - Inspection & Design Reconciliation
- [x] Inspect existing `frontend/` auth, router, layout, API client, and formatters
- [x] Inspect `backend/` routes, controllers, and schemas for real API contracts
- [x] Read all 5 installed skills (`design-taste-frontend`, `emil-design-eng`, `impeccable`, `ui-ux-pro-max`, `gsd`)
- [x] Document skill resolutions and backend discrepancies in `.planning/DESIGN-DECISIONS.md`

## Phase 1 - Project Scaffold & Tooling
- [x] Initialize `frontend-emp/` Vite + React app (`package.json`, `vite.config.js`, `.env.example`, `index.html`, `README.md`)
- [x] Install dependencies (`react`, `react-dom`, `react-router-dom`, `axios`, `date-fns`, `@phosphor-icons/react`, `@fontsource/manrope`, `@fontsource/jetbrains-mono`)

## Phase 2 - Design System, Formatters & Core Services
- [x] Implement CSS token system (`tokens.css`, `global.css`, `print.css`) with strict light palette, typography scale, motion curves, and reduced-motion rules
- [x] Implement shared formatters (`formatCurrency`, `formatDate`, `formatDuration`, `formatTimer`, `csvExport`, `payroll`)
- [x] Implement API client (`axiosInstance.js` with token injection & 401 refresh queue), `authService.js`, `attendanceService.js`, `employeeService.js`, `calendarService.js`
- [x] Implement `AuthProvider`, `ProtectedRoute`, `RoleGuard` (`EMPLOYEE`, `SUPERVISOR`, `HR_MANAGER`, `SUPER_ADMIN` self-service), `GuestRoute`, `ToastProvider`

## Phase 3 - Reusable Component Library & App Shell
- [x] Build shared primitives in `src/components/`: `Button`, `Input`, `Select`, `Textarea`, `Modal`, `ConfirmDialog`, `Badge`, `StatCard`, `SegmentedControl`, `DataTable` + `Pagination`, `Toast`, `Skeleton`, `EmptyState`, `Banner`, `Tooltip`, `UserMenu`
- [x] Build `EmployeeLayout` (collapsible sidebar + slim topbar + mobile/tablet drawer)

## Phase 4 - Feature Pages
- [x] Login & Unauthorized / NotFound pages
- [x] Dashboard & Live Web Check-In (`/employee/dashboard`) with KPI strip, Shift & Policy eligibility, Webcam capture + GPS check-in, Active session timer + work-state segmented control + 5-min ping engine + offline `localStorage` queue + check-out summary modal
- [x] Past Attendance (`/employee/attendance`) with date/status filters, period summary strip, paginated table, and RFC-4180 CSV export
- [x] Leaves & Holidays (`/employee/leaves`) with status/type summaries, Request Leave modal with inclusive day count & overlap handling, Cancel Request flow, and keyboard-navigable interactive monthly calendar
- [x] Salary Summary (`/employee/salary`) with period selector, transparent earnings/deductions formula breakdown, Estimated Net Pay banner, and `#printable-payslip` `@media print` styling
- [x] My Profile (`/employee/profile`) with key/value identity & job card, biometric/passkey status + HR/kiosk callout (including HR Portal redirect for HR roles), and Change Password modal

## Phase 5 - Playwright Verification & Skill Audit
- [x] Start `frontend-emp` dev server and test all workflows (desktop `1440x900` + tablet `768x1024`) with Playwright MCP
- [x] Capture screenshots and inspect console/network errors
- [x] Run skill-based audit (`design-taste-frontend`, `emil-design-eng`, `impeccable`, `ui-ux-pro-max`), fix findings, and re-verify
