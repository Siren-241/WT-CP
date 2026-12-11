# Project State

- **Current Phase:** Phase 5 - Verification & Skill Audit Complete
- **Last Completed:** Phase 5 - Playwright E2E verification (desktop + tablet), UI audit fixes, HR self-service role scope, and final build/lint
- **Active Decisions:** See `.planning/DESIGN-DECISIONS.md`
- **Blockers / Notes:**
  - Existing `frontend/` and `backend/` remain strictly untouched; `frontend-emp/` is UI-only and not connected to a live backend yet.
  - `PORTAL_ALLOWED_ROLES` permits `EMPLOYEE`, `SUPERVISOR`, `HR_MANAGER`, and `SUPER_ADMIN` strictly for personal attendance, leaves, and salary self-service; all HR approvals and administrative handling stay in the separate HR Portal (`VITE_HR_PORTAL_URL`).
  - `VITE_API_BASE_URL` defaults to `/api/v1` via Vite proxy to `http://localhost:8000` (configurable in `.env`).
