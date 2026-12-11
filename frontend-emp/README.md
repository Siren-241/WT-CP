# Employee Portal (`frontend-emp`)

Standalone React + Vite web portal for **Factory Smart Attendance & Automated Work-Hour Monitoring**.

## Prerequisites

- Node.js 18+
- Running backend API server (default `http://localhost:8000`)

## Setup & Run

```bash
cd frontend-emp
cp .env.example .env
npm install
npm run dev
```

The app runs on `http://localhost:3001` and proxies `/api` requests to `http://localhost:8000`.

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `VITE_API_BASE_URL` | Backend API base URL | `/api/v1` |
| `VITE_APP_NAME` | Portal display title | `Factory Employee Portal` |
| `VITE_HR_PORTAL_URL` | Origin URL of the HR/Admin & Kiosk frontend | `http://localhost:3000` |
| `VITE_TOKEN_KEY` | `localStorage` key for access JWT | `emp_access_token` |
| `VITE_REFRESH_TOKEN_KEY` | `localStorage` key for refresh JWT | `emp_refresh_token` |
| `VITE_DEMO_MODE` | Use in-browser mock API (`true` for UI preview without backend, `false` for live API) | `false` |

## Build & Lint

```bash
npm run build
npm run lint
```
