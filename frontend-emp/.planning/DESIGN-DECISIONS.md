# Design Decisions & Implementation Assessment

**Project:** Employee Portal (`frontend-emp/`) — Factory Smart Attendance & Automated Work-Hour Monitoring System
**Design Read:** Operate-first industrial employee portal for factory workers and supervisors, with a calm, high-clarity Midnight Teal & off-white (`#F8FAFC`) visual language and zero-distraction data precision.

---

## 1. Skills Read & Governing Responsibilities

All 5 installed skills were read directly from disk before any code was written:

1. **`design-taste-frontend`** (`~/.agents/skills/design-taste-frontend/SKILL.md`)
   - *Responsibility:* Page composition, anti-slop rules, layout asymmetry, icon discipline (`@phosphor-icons/react`), typography anti-defaults, zero em-dash rule, shape consistency lock, and reduced-motion / hardware-acceleration guardrails.
   - *Dials set from brief:* `DESIGN_VARIANCE: 5`, `MOTION_INTENSITY: 4`, `VISUAL_DENSITY: 6` (calm industrial Operate tool with asymmetric composition on the dashboard and structured density in tables).
   - *Note:* `design-taste-frontend` §13 notes it is primarily for marketing/landing pages and points dashboards to official/structured systems; therefore we take its composition, icon, zero-em-dash, and anti-slop rules while deferring operational density and table/form ergonomics to `impeccable` (`operate.md`) and `ui-ux-pro-max`.

2. **`emil-design-eng`** (`~/.agents/skills/emil-design-eng/SKILL.md`)
   - *Responsibility:* Micro-interactions, easing (`--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`), durations (`< 300ms`, exit faster than enter), `:active` press scale (`0.97`), never animating from `scale(0)` (min `0.95`), trigger-anchored `transform-origin` on popovers (modals centered), `@media (hover: hover) and (pointer: fine)` hover gating, `transform`/`opacity`-only GPU animation, and `prefers-reduced-motion` support.

3. **`impeccable`** (`~/.agents/skills/impeccable/SKILL.md`, `operate.md`, `read.md`, `craft-floor.md`, `typeset.md`, `critique.md`, `polish.md`)
   - *Responsibility:* Surface modes (`Operate` for dashboard, attendance, leaves; `Read` for salary payslip and profile), typography scale (`rem` fixed scale, `tabular-nums`, 45-75ch reading measure), zero eyebrows/kickers above headings, single elevation model (border OR shadow, never ghost cards), no nested cards, no >1px colored left/right borders on alerts, complete interactive states, and cognitive load restraint.

4. **`ui-ux-pro-max`** (`~/.agents/skills/ui-ux-pro-max/SKILL.md`, `references/quick-reference.md`)
   - *Responsibility:* Accessibility (WCAG AA 4.5:1 text contrast, 3:1 large/focus contrast, visible focus rings, ARIA roles/live regions, modal focus trap + Esc + focus restore), 44x44px minimum touch targets with 8px+ gaps, inline form validation + accessible error summaries, responsive structural collapse (`>= 768px` tablet & desktop), and sortable/accessible tables.

5. **`gsd`** (`~/.agents/skills/gsd/SKILL.md`)
   - *Responsibility:* Phase-by-phase execution tracking via `.planning/ROADMAP.md` and `.planning/STATE.md` with goal-backward verification per phase.

---

## 2. Skill Conflicts & Resolutions

1. **Dark Mode Mandate (`design-taste-frontend` §6.C/§8) vs. Brief Mandate ("No dark mode")**
   - *Conflict:* `design-taste-frontend` defaults to dual light/dark mode; user brief and factory shared-kiosk/tablet lighting require white industrial light mode only.
   - *Resolution:* Priority 1 (User requirements) + `impeccable` ("The brief wins"). Shipped strict light-mode tokens (`#F8FAFC` canvas, `#FFFFFF` cards, `#E2E8F0` borders).

2. **Spacious Airy Composition (`design-taste-frontend` §4.3) vs. Operational Data Density (`ui-ux-pro-max` & `impeccable/operate.md`)**
   - *Conflict:* High-variance landing-page whitespace conflicts with scanning multi-column attendance logs and shift parameters.
   - *Resolution:* Dashboard uses generous whitespace (`24px` section gaps) and an asymmetric 2-column primary workspace (dominant Check-In / Active Session panel beside a quieter Shift & Policy panel) + a unified 5-metric KPI strip separated by hairline dividers rather than 5 heavy boxed cards. Data tables use efficient row density (`48px` row height, `13-14px` tabular cells, `44px` interactive controls).

3. **Motion Polish (`emil-design-eng`) vs. Calm Persistent Timer & Ping Screen (`Operate` mode)**
   - *Conflict:* Noticeable animations on a screen viewed all shift long become fatiguing; `emil-design-eng` explicitly bans distracting motion on high-frequency UI.
   - *Resolution:* Ticking `HH:MM:SS` timer updates digits silently with `font-variant-numeric: tabular-nums` and zero scale/pulse animation. Motion is restricted to meaningful transitions: `150ms` button `:active` scale (`0.97`), `180ms-240ms` modal/dropdown/toast enter-exit, segmented control indicator slide, and skeleton shimmer (disabled under `prefers-reduced-motion: reduce`).

4. **Typography Choice (`design-taste-frontend` §4.1 vs. existing `frontend/` `Inter`)**
   - *Conflict:* Existing `frontend/` uses Google Fonts `Inter`; `design-taste-frontend` discourages `Inter` and recommends self-hosted/bundled fonts over external `<link>` tags.
   - *Resolution:* Use self-hosted `@fontsource/manrope` (workhorse geometric-humanist sans with crisp numerals) + `@fontsource/jetbrains-mono` for `employeeCode`, timestamps, and tabular timers via Vite asset bundling. Zero external Google Fonts `<link>` requests.

5. **Icon Library (`design-taste-frontend` §3.C vs. existing `frontend/` `lucide-react`)**
   - *Conflict:* Existing `frontend/` uses `lucide-react`; `design-taste-frontend` prefers `@phosphor-icons/react` and discourages `lucide-react` for new builds.
   - *Resolution:* Use `@phosphor-icons/react` exclusively across `frontend-emp/` with consistent `weight="regular"` (and `weight="fill"` only for active/status icons where needed), zero Lucide, zero hand-rolled SVG icons, and zero emojis.

6. **Elevation & Alert Styling (`impeccable/craft-floor.md` vs. typical alert/card defaults)**
   - *Rule enforced:* Single elevation rule (flat `#FFFFFF` panels with `1px solid #E2E8F0` border and `12px` radius; soft shadows only on modals/dropdowns/toasts). No nested cards inside cards (use `1px` dividers or `#F1F5F9` subtle surface bands inside panels). No colored `border-left` > 1px on alerts (use uniform `1px` semantic border + subtle tint + icon). Zero em-dashes (`—` / `–`) anywhere in copy or formatters (use `-` or `Not recorded`).

---

## 3. Unified Design System Tokens

- **Canvas & Surfaces:** `--bg-canvas: #F8FAFC`, `--bg-surface: #FFFFFF`, `--bg-subtle: #F1F5F9`, `--border-default: #E2E8F0`, `--border-strong: #CBD5E1`
- **Brand & Accent:** `--accent-primary: #0F4C5C` (Midnight Teal), `--accent-hover: #0D9488`, `--accent-subtle: rgba(15, 76, 92, 0.08)`
- **Alert / Check-Out Coral:** `--coral-solid: #F43F5E` (Check Out CTA & destructive buttons with white text? Wait: `#FFFFFF` on `#F43F5E` is ~3.6:1, which passes large text 3:1 but fails 4.5:1 normal text! Therefore for normal-size text on solid coral buttons we use `#E11D48` / `#BE123C` or `#BE123C` text on light coral tint `rgba(244, 63, 94, 0.09)` — let's use `#D82548` / `#BE123C` for solid button fill so `#FFFFFF` passes >= 4.5:1 WCAG AA while keeping `--coral-accent: #F43F5E` for icon/border highlights!)
  - Let's verify contrast ratios carefully:
    - `#FFFFFF` on `#0F4C5C`: > 9.4:1 (AAA)
    - `#FFFFFF` on `#BE123C`: ~6.3:1 (AA/AAA)
    - `#0F4C5C` on `#F8FAFC` / `#FFFFFF`: > 9.0:1
    - `#1E293B` on `#FFFFFF`: ~14.6:1
    - `#475569` on `#FFFFFF`: ~7.5:1
    - `#64748B` for secondary hints (`#94A3B8` fails 4.5:1 on white, so use `#64748B` ~4.7:1 for small readable hints and `#94A3B8` strictly for non-essential decorative dividers/icons)
- **Typography:** `--font-sans: 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif`, `--font-mono: 'JetBrains Mono', ui-monospace, monospace`
- **Radii:** `--radius-sm: 6px` (badges/chips), `--radius-md: 8px` (inputs/buttons), `--radius-lg: 12px` (panels/modals)
- **Motion:** `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`, `--duration-press: 150ms`, `--duration-ui: 200ms`, `--duration-modal: 240ms`

---

## 4. Existing Backend & Frontend Contract Inspection Findings

### Existing Frontend Reference Patterns
- **Roles** ([roles.js](file:///e:/COLLEGE%20OFF/Third%20Year/Sem%201/EDI%20Final%20Sem%205/WT-CP/frontend/src/config/roles.js)): Existing HR app only defines `HR_MANAGER` and `SUPER_ADMIN`. Backend `USER_ROLES` ([constant.js](file:///e:/COLLEGE%20OFF/Third%20Year/Sem%201/EDI%20Final%20Sem%205/WT-CP/backend/src/constant.js)) defines `SUPER_ADMIN`, `HR_MANAGER`, `SUPERVISOR`, `EMPLOYEE`. `frontend-emp/` will authorize `EMPLOYEE` and `SUPERVISOR`.
- **Auth & Tokens:** `POST /api/v1/auth/login` accepts `{ employeeCode, email, password }` and returns `{ data: { token, accessToken, refreshToken, user } }`. Refresh uses `POST /api/v1/auth/refresh` (or `/refresh-token`) with `{ refreshToken }`. `GET /api/v1/auth/me` returns snake_case DB columns (`employee_code`, `first_name`, etc.). `POST /api/v1/auth/change-password` accepts `{ currentPassword, newPassword }`.
- **API Base URL:** `VITE_API_BASE_URL` (e.g., `http://localhost:8000/api/v1` or `/api/v1` via Vite proxy to `http://localhost:8000`).

### Backend Contract Discrepancies Found (Untouched Backend)
1. **`GET /api/v1/attendance/records` (`403` for `EMPLOYEE`):** Currently gated by `authorizeRoles(SUPER_ADMIN, HR_MANAGER)` in `backend/src/routes/attendance.routes.js`. `frontend-emp/` calls it with `{ employeeCode, startDate, endDate, page, limit }` as specified; when a `403` is returned, it surfaces an honest status notice and falls back for active-session / recent punches to `GET /api/v1/attendance/recent` (filtered client-side to `employee_code === user.employeeCode`) + locally cached check-in session metadata so the app never crashes.
2. **`GET /api/v1/attendance/leaves` & `POST /api/v1/attendance/leaves` (`403` for `EMPLOYEE` + missing fields):** Both currently require `HR_MANAGER` / `SUPER_ADMIN`, and `employee_leaves` lacks `status`, `reason`, and a `DELETE` cancel endpoint. `frontend-emp/` calls the real endpoints first, displays a clear permission notice when the backend returns `403`, and handles `DELETE /attendance/leaves/:id` gracefully if unimplemented (`404`/`405`).
3. **`GET /api/v1/calendar/holidays` (`403` for `EMPLOYEE`):** Currently restricted to `HR_MANAGER` / `SUPER_ADMIN` in `calendar.routes.js`. On `403`, the calendar displays an honest notice while still rendering generated Sundays and any available leave overlays.
4. **`POST /api/v1/attendance/verify-face` (SHA-512 Stub):** Untouched backend compares raw image SHA-512 hash against `employees.face_embedding` and rejects (`400` if unenrolled, `401` if mismatch). `frontend-emp/` sends the real `FormData` (`image`, `source: "WEB"`, `locationLat`, `locationLng`) and displays clear, recovery-focused messages for `400`, `401`, `403`, and `409`.
5. **Overtime Pay Rate:** `system_settings` does not include an overtime multiplier field. We define a clearly labeled constant `OVERTIME_RATE_MULTIPLIER = 1.5` (1.5x regular hourly equivalent) in `src/utils/payroll.js` and display it transparently in the Salary Summary breakdown.
