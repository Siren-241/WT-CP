# API Contract Specification

This document defines the single source of truth for the Application Programming Interface (API). All endpoints use JSON for request and response payloads, except multipart file uploads. Passive voice and Simple Technical English are used throughout this specification.

---

## Pre-Deployment & Testing Notes

> [!CAUTION]
> **Pre-Deployment Security Notice — Unprotected Endpoints & Secrets**
> - **`POST /api/v1/auth/register` is currently UNPROTECTED (Public)**: This endpoint is temporarily open to allow bootstrapping, seeding, and developer testing without pre-existing tokens. **It MUST be changed before deployment** (removed completely in favor of `POST /api/v1/employees`).
> - **Hardware Token Secret**: The hardware terminal endpoints (`/api/v1/hardware/*`) use a fallback dev token (`factory_hw_secret_key_2026`). In production, `HARDWARE_SECRET_TOKEN` must be set via environment variables to a secure, rotated secret.

> [!NOTE]
> **Persistent Test Admin Account (DO NOT DELETE)**
> A dedicated test administrator account is provisioned for testing and evaluation purposes. **Do NOT delete or alter this account:**
> - **Employee Code**: `EMP-TEST-ADMIN`
> - **Password**: `SecurePassword123!`
> - **Role**: `SUPER_ADMIN`

---

## 1. Authentication & Security Module

### `POST /api/v1/auth/login`
Authentication is performed using employee credentials. A JSON Web Token (JWT) is returned upon success.

* **Request Body:**
```json
{
  "employeeCode": "EMP-TEST-ADMIN",
  "password": "SecurePassword123!"
}
```

* **Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsIn...",
    "refreshToken": "d8e8fca2...",
    "user": {
      "employeeCode": "EMP-TEST-ADMIN",
      "firstName": "Super",
      "lastName": "Admin",
      "role": "SUPER_ADMIN"
    }
  }
}
```

### `POST /api/v1/auth/register` (Temporary Dev/Bootstrap Endpoint)

> **Security Warning**: Unprotected in development. Must be disabled or restricted to `SUPER_ADMIN` prior to production deployment.

* **Access**: Public (Development only — change before deployment)
* **Request Body:**
```json
{
  "employeeCode": "EMP-HR-01",
  "firstName": "Jane",
  "lastName": "Smith",
  "email": "jane.smith@factory.com",
  "phone": "+919876543210",
  "role": "HR_MANAGER",
  "departmentCode": "DEPT-SYSADMIN",
  "shiftId": "a1b2c3d4-e5f6-7a8b-9c0d-e1f2a3b4c5d6",
  "baseSalary": 60000.00,
  "salaryType": "MONTHLY",
  "password": "SecurePassword123!"
}
```

* **Response (201 Created):**
```json
{
  "statusCode": 201,
  "data": {
    "employeeCode": "EMP-HR-01",
    "firstName": "Jane",
    "lastName": "Smith",
    "email": "jane.smith@factory.com",
    "role": "HR_MANAGER"
  },
  "message": "Employee registered successfully",
  "success": true
}
```

### `POST /api/v1/auth/refresh-token`

A new access token is issued when a valid refresh token is submitted. The active session is maintained.

* **Request Body:**

```json
{
  "refreshToken": "d8e8fca2..."
}

```

* **Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsIn..."
  }
}

```

### `POST /api/v1/auth/change-password`

Password updates are processed through this endpoint. Password changes are required during initial login.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Request Body:**

```json
{
  "currentPassword": "InitialTempPassword!",
  "newPassword": "NewSecurePassword123!"
}

```

* **Response (200 OK):**

```json
{
  "success": true,
  "message": "Password updated successfully"
}

```

---

## 2. Master Data & Configuration Module

### `POST /api/v1/departments`

A new department is created in the system. The `departmentCode` is set as the primary identifier.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Request Body:**

```json
{
  "departmentCode": "DEPT-ASSM",
  "name": "Assembly Floor",
  "isMobileEnabled": false
}

```

* **Response (201 Created):**

```json
{
  "success": true,
  "data": {
    "departmentCode": "DEPT-ASSM",
    "name": "Assembly Floor",
    "isMobileEnabled": false
  }
}

```

### `GET /api/v1/departments`

All registered departments are retrieved.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Response (200 OK):**

```json
{
  "success": true,
  "data": [
    {
      "departmentCode": "DEPT-ASSM",
      "name": "Assembly Floor",
      "isMobileEnabled": false
    }
  ]
}

```

### `PUT /api/v1/departments/:departmentCode`

Department details are modified. The department-level mobile attendance override is updated here.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Request Body:**

```json
{
  "name": "Assembly Floor Alpha",
  "isMobileEnabled": true
}

```

* **Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "departmentCode": "DEPT-ASSM",
    "name": "Assembly Floor Alpha",
    "isMobileEnabled": true
  }
}

```

### `POST /api/v1/shifts`

A new shift configuration is defined. Shift timings, break durations, grace periods, and overtime limit buffers are established.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Request Body:**

```json
{
  "shiftName": "General Day Shift",
  "startTime": "08:00:00",
  "endTime": "17:00:00",
  "scheduledDurationMinutes": 480,
  "breakDurationMinutes": 60,
  "gracePeriodMinutes": 15,
  "otLimitBufferMinutes": 30
}

```

* **Response (201 Created):**

```json
{
  "success": true,
  "data": {
    "id": "b1a2c3d4-5678-4000-8000-000000000003",
    "shiftName": "General Day Shift",
    "scheduledDurationMinutes": 480
  }
}

```

### `GET /api/v1/shifts`

All shift configurations are retrieved.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Response (200 OK):**

```json
{
  "success": true,
  "data": [
    {
      "id": "b1a2c3d4-5678-4000-8000-000000000003",
      "shiftName": "General Day Shift",
      "startTime": "08:00:00",
      "endTime": "17:00:00",
      "scheduledDurationMinutes": 480,
      "breakDurationMinutes": 60,
      "gracePeriodMinutes": 15,
      "otLimitBufferMinutes": 30
    }
  ]
}

```

### `PUT /api/v1/shifts/:id`

An existing shift configuration is updated.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Request Body:**

```json
{
  "shiftName": "Updated Day Shift",
  "startTime": "08:00:00",
  "endTime": "17:00:00",
  "scheduledDurationMinutes": 480,
  "breakDurationMinutes": 60,
  "gracePeriodMinutes": 15,
  "otLimitBufferMinutes": 45
}

```

* **Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "id": "b1a2c3d4-5678-4000-8000-000000000003",
    "shiftName": "Updated Day Shift"
  }
}

```

### `GET /api/v1/settings`

Global system configurations are retrieved. Network rules, geofence parameters, and data retention settings are returned.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "mobileAttendanceEnabled": false,
    "allowedWifiSsids": ["Factory_Industrial_Corp"],
    "allowedWifiBssids": ["00:14:22:01:23:45"],
    "allowedIpSubnets": ["192.168.10.0/24"],
    "geofenceLatitude": 18.5204,
    "geofenceLongitude": 73.8567,
    "geofenceRadiusMeters": 150,
    "retentionPeriodDays": 90
  }
}

```

### `PUT /api/v1/settings`

Global system settings are modified. Access is restricted to users with the `SUPER_ADMIN` role.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Request Body:**

```json
{
  "mobileAttendanceEnabled": true,
  "allowedWifiSsids": ["Factory_Industrial_Corp", "Factory_Guest_Office"],
  "allowedWifiBssids": ["00:14:22:01:23:45"],
  "allowedIpSubnets": ["192.168.10.0/24"],
  "geofenceLatitude": 18.5204,
  "geofenceLongitude": 73.8567,
  "geofenceRadiusMeters": 200,
  "retentionPeriodDays": 90
}

```

* **Response (200 OK):**

```json
{
  "success": true,
  "message": "System settings updated successfully"
}

```

---

## 3. Employee & Biometric Management Module

### `POST /api/v1/employees`      HR Manager will handle

A new employee record is created. The record is linked to a `departmentCode` and a `shiftId`.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Request Body:**

```json
{
  "employeeCode": "EMP-9402",
  "firstName": "Ramesh",
  "lastName": "Patel",
  "email": "ramesh.patel@factory.com",
  "phone": "+919876543210",
  "role": "EMPLOYEE",
  "departmentCode": "DEPT-ASSM",
  "shiftId": "b1a2c3d4-5678-4000-8000-000000000003",
  "baseSalary": 45000.00,
  "salaryType": "MONTHLY",
  "password": "InitialTempPassword!"
}

```

* **Response (201 Created):**

```json
{
  "success": true,
  "data": {
    "employeeCode": "EMP-9402",
    "firstName": "Ramesh",
    "lastName": "Patel"
  }
}

```

### `GET /api/v1/employees`     HR dashboard

A paginated list of employees is retrieved. Filtering by `departmentCode` and active status is supported. The query parameter `?hardwareAssigned=true` is supported to populate selection lists in simulation environments.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Response (200 OK):**

```json
{
  "success": true,
  "pagination": {
    "totalRecords": 150,
    "currentPage": 1,
    "totalPages": 3
  },
  "data": [
    {
      "employeeCode": "EMP-9402",
      "firstName": "Ramesh",
      "lastName": "Patel",
      "departmentCode": "DEPT-ASSM",
      "isActive": true
    }
  ]
}

```

### `GET /api/v1/employees/:employeeCode`

Detailed profile information for a specific employee is retrieved. Accessible by the employee themselves (`employeeCode` matching token) or `HR_MANAGER` / `SUPER_ADMIN` (`403 Forbidden` otherwise).

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "employeeCode": "EMP-9402",
    "firstName": "Ramesh",
    "lastName": "Patel",
    "email": "ramesh.patel@factory.com",
    "phone": "+919876543210",
    "role": "EMPLOYEE",
    "departmentCode": "DEPT-ASSM",
    "shiftId": "b1a2c3d4-5678-4000-8000-000000000003",
    "baseSalary": 45000.00,
    "salaryType": "MONTHLY",
    "isActive": true,
    "hasBiometricData": false
  }
}

```

### `PUT /api/v1/employees/:employeeCode`

An employee profile is updated. Account deactivation (termination/resignation) is managed by updating the `isActive` property within this payload.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Request Body:**

```json
{
  "firstName": "Ramesh",
  "lastName": "Patel",
  "email": "ramesh.patel@factory.com",
  "phone": "+919876543210",
  "departmentCode": "DEPT-ASSM",
  "shiftId": "b1a2c3d4-5678-4000-8000-000000000003",
  "baseSalary": 50000.00,
  "salaryType": "MONTHLY",
  "isActive": false 
}

```

* **Response (200 OK):**

```json
{
  "success": true,
  "message": "Employee profile updated successfully"
}

```

### `POST /api/v1/employees/:employeeCode/biometrics`

A facial image is uploaded to **enroll or update** the employee's face template by the employee themselves (from Profile) or `HR_MANAGER` / `SUPER_ADMIN`. Using InsightFace SCRFD-10GF + ArcFace ResNet-50 (`w600k_r50.onnx`), the backend verifies a single clear face (`422 Unprocessable Entity` on 0 faces, >1 faces, or low-quality/blurry/dark frames) and stores/updates the 512-dimensional `vector(512)` embedding in `employees.face_embedding`. Check-in via `/attendance/verify-face` remains strictly read-only against the stored template.

* **Headers:** `Authorization: Bearer <TOKEN>`, `Content-Type: multipart/form-data`
* **Form Data:** `image: <binary_file>`
* **Response (200 OK):**

```json
{
  "success": true,
  "data": { "employeeCode": "EMP-1002", "updated": false },
  "message": "Face embedding extracted and enrolled successfully"
}
```

### `DELETE /api/v1/employees/:employeeCode/biometrics`

Clears the stored facial template for the specified employee (`SUPER_ADMIN`, `HR_MANAGER`).

---

## 4. Hardware Integration & Attendance Core

### `POST /api/v1/hardware/biometric-punch`

Biometric punch events from physical terminals or simulation software are received. Authentication is validated using a pre-shared hardware token.

* **Headers:** `X-Hardware-Token: <SECRET_KEY>`
* **Request Body:**

```json
{
  "employeeCode": "EMP-9402",
  "verificationType": "FACE",
  "verified": true,
  "eventType": "CHECK_IN",
  "timestamp": "2026-10-07T08:00:00Z"
}

```

* **Response (200 OK):**

```json
{
  "success": true,
  "message": "Punch recorded successfully",
  "data": {
    "sessionId": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11"
  }
}

```

* **Processing Rules:**
* **Debouncing:** Identical punch events received within 5 minutes for the same `employeeCode` are ignored. A `200 OK` status is returned.
* **Channel Collision:** Punch requests are rejected with a `409 Conflict` status if an active Web or Mobile session exists for the same `employeeCode`.
* **Night Shift Handling:** Open sessions within the previous 14 hours are queried. Shifts spanning across midnight are matched correctly.
* **Early Arrival Truncation:** Check-in timestamps recorded prior to the official shift start time are truncated. Calculations begin at the official shift start time.



### `POST /api/v1/hardware/heartbeat`     Not yet researched , yet to decieded

A heartbeat signal is transmitted from physical biometric hardware every 60 seconds to signal operational status.

* **Headers:** `X-Hardware-Token: <SECRET_KEY>`
* **Request Body:**

```json
{
  "terminalId": "TERM-FL1-01",
  "status": "ONLINE",
  "timestamp": "2026-10-07T08:00:00Z"
}

```

* **Response (200 OK):**

```json
{
  "success": true
}

```

### `POST /api/v1/attendance/verify-face`

A Web Portal or Mobile App attendance session is initialized. The camera frame runs through SCRFD face detection, image quality gates (minimum resolution, single face, pose, lighting, Laplacian sharpness), 5-point similarity alignment, and ArcFace ResNet-50 512-d embedding comparison against `employees.face_embedding`. Check-in is marked **only** when verification passes (`similarity >= FACE_MATCH_THRESHOLD`, default `0.42`).

* **Headers:** `Authorization: Bearer <TOKEN>`, `Content-Type: multipart/form-data`
* **Form Data:** `image: <binary_jpeg>`, `source: "WEB" | "MOBILE"`, `clientIp: "192.168.10.45"`, `wifiBssid: "00:14:22:01:23:45"`, `locationLat: 18.52041`, `locationLng: 73.85672`
* **Error Responses:** `400` if no face is enrolled yet; `401` if cosine similarity is below threshold (no check-in recorded); `422` if no face, multiple faces, or low-quality image; `403` on geofence/network/mobile policy violation; `409` on active hardware collision.
* **Response (200 OK):**

```json
{
  "success": true,
  "matched": true,
  "confidenceScore": 0.94,
  "data": {
    "sessionId": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
    "checkInTime": "2026-10-07T08:30:12Z",
    "status": "IN_PROGRESS"
  }
}

```

* **Processing Rule:** When a geofence is configured (`geofenceLatitude` and `geofenceLongitude` are set), `locationLat` and `locationLng` are required and the employee must be within `geofenceRadiusMeters` of the configured center. Missing/invalid coordinates return `400 Bad Request`; coordinates outside the radius return `403 Forbidden`. If no geofence is configured, this check is skipped.

### `POST /api/v1/attendance/ping`

Keep-alive pings (every 5-10 minutes) and cached offline pings are ingested. An array is strictly required. For live connections, an array of length 1 is sent. For offline recoveries, an array containing up to 50 cached pings is sent.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Request Body:**

```json
{
  "sessionId": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  "pings": [
    {
      "recordedAt": "2026-10-07T09:00:00Z",
      "clientIp": "192.168.10.45",
      "wifiBssid": "00:14:22:01:23:45",
      "wifiSsid": "Factory_Industrial_Corp",
      "locationLat": 18.52041,
      "locationLng": 73.85672,
      "state": "WORKING"
    }
  ]
}

```

* **Response (200 OK - Active):**

```json
{
  "success": true,
  "pingsProcessed": 1,
  "sessionStatus": "IN_PROGRESS",
  "outOfGeofenceWarning": false,
  "autoCheckedOut": false
}
```

* **Response (200 OK - Automatic Check-Out Triggered):**

```json
{
  "success": true,
  "data": {
    "autoCheckedOut": true,
    "reason": "OUT_OF_GEOFENCE",
    "sessionId": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
    "checkOutTime": "2026-10-07T17:10:00.000Z",
    "totalRegularMinutes": 480,
    "totalOvertimeMinutes": 0,
    "status": "PRESENT"
  },
  "pingsProcessed": 1,
  "sessionStatus": "PRESENT",
  "autoCheckedOut": true,
  "reason": "OUT_OF_GEOFENCE"
}
```

* **Processing Rule:** Ping timestamps exceeding server time are rejected (`400 Bad Request`). When a plant geofence is active and ping coordinates fall outside `geofenceRadiusMeters`, state is flagged as `BOUNDARY_CASE`. Remaining continuously outside the geofence for `OUT_OF_GEOFENCE_CHECKOUT_MINUTES` (default `5` min) or in `LEFT_WORK` for `10` minutes automatically checks out the session and returns `autoCheckedOut: true`.

### `POST /api/v1/attendance/check-out`

An active Web or Mobile session is manually terminated. Calculations for regular hours and overtime are executed.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Request Body:**

```json
{
  "sessionId": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11"
}

```

* **Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "checkOutTime": "2026-10-07T17:00:00Z",
    "totalRegularMinutes": 480,
    "totalOvertimeMinutes": 0,
    "status": "PRESENT",
    "needsHrReview": false,
    "hrReviewReason": null
  }
}
```

* **Multi-Segment Resume & Short-Hours Rule:** Checking in again after checking out earlier the same day (across Web/Mobile/Hardware/Passkey) automatically resumes the same-day session while carrying forward previously worked minutes (`priorWorkedMinutes`, `resumeCount`). On check-out, total daily hours below the shift's `scheduledDurationMinutes` mark `status = "HALF_DAY"` and set `needsHrReview = true` (`"Short working hours ... verify if stepped out on official duty"`).

## Windows Hello Attendance Terminal

The standalone `/attendance/terminal` page identifies employees through discoverable WebAuthn credentials; it does not ask the employee to select an identity. HR enrolls employees first at `/hr/passkeys`. The terminal endpoints are public because the authenticator assertion is the identity proof; registration and enrollment-status endpoints require an authenticated `HR_MANAGER` or `SUPER_ADMIN` token.

WebAuthn stores the credential ID, public key, user handle, and authenticator metadata. It never stores fingerprint images or templates. Windows Hello may use the configured biometric or device PIN as its user-verification method.

### `GET /api/v1/webauthn/enrollments`

Returns active employees and their passkey enrollment status. Requires an HR/Admin bearer token.

### `POST /api/v1/webauthn/registration/options`

Creates short-lived registration options for one active employee. Requires an HR/Admin bearer token.

* **Request Body:**

```json
{
  "employeeCode": "EMP-9402"
}
```

* **Response data:** `{ "challengeId": "<uuid>", "options": { "...": "WebAuthn creation options" } }`
* The employee must be present to verify with Windows Hello. An employee can have one enrolled passkey.

### `POST /api/v1/webauthn/registration/verify`

Verifies the browser's registration response and saves the credential. Requires an HR/Admin bearer token.

* **Request Body:** `{ "challengeId": "<uuid>", "response": { "...": "WebAuthn registration response" } }`
* **Response:** `201 Created` after successful origin, RP ID, challenge, and user-verification checks.

### `POST /api/v1/webauthn/authentication/options`

Creates discoverable-credential options for the public attendance terminal. No employee code or bearer token is supplied.

### `POST /api/v1/webauthn/authentication/verify`

Verifies a Windows Hello assertion, identifies the employee from the enrolled credential, and records the next check-in or check-out punch. Each challenge expires after five minutes and can be used once. An open Web or Mobile session is rejected with `409 Conflict`.

* **Request Body:** `{ "challengeId": "<uuid>", "response": { "...": "WebAuthn authentication response" } }`
* **Response data:** Includes the employee, `action` (`CHECK_IN` or `CHECK_OUT`), and updated attendance session.
* **Configuration:** Localhost uses `WEBAUTHN_RP_ID=localhost` and `WEBAUTHN_ORIGIN=http://localhost:3000`. Production requires HTTPS and an explicitly configured origin and matching RP ID.

---

## 5. Reporting, Leave Approval & Payroll Module

Attendance logs, leaves, holidays, and personal payroll summaries are accessible to authenticated employees strictly scoped to their own `employeeCode` (`403 Forbidden` if querying another employee). HR management (`HR_MANAGER` / `SUPER_ADMIN`) has full workforce access, leave review controls, and Excel summary exports.

### `GET /api/v1/attendance/live-status`

*(HR/Admin only)* Returns the count of active employees with an open attendance session today, plus counts by department.

### `GET /api/v1/attendance/records`

Returns attendance sessions with database-side filters and pagination. Non-HR tokens (`EMPLOYEE`, `SUPERVISOR`) are strictly scoped to their own `employeeCode`.

* **Query Parameters:** `startDate`, `endDate` (`YYYY-MM-DD`), `departmentCode` (HR only), `employeeCode`, `status` (`PRESENT`, `HALF_DAY`, `ABSENT`, `ON_LEAVE`, `IN_PROGRESS`, `REQUIRES_HR_REVIEW`, `ALL`), `needsHrReview` (`true` | `false`), `search` (HR name/code/dept search), `sortBy` (`attendanceDate`, `employeeName`, `employeeCode`, `departmentCode`, `checkInTime`, `checkOutTime`, `totalRegularMinutes`, `totalOvertimeMinutes`, `status`, `source`, `needsHrReview`), `sortOrder` (`asc` | `desc`), `page` (default `1`), `limit` (default `50`, max `100`), `format=json|csv`.
* **JSON response:** `data` contains the current page (including `departmentName`, `shiftName`, `scheduledDurationMinutes`, `source`, `needsHrReview`, `hrReviewReason`, `resumeCount`); top-level includes `flaggedCount` (for HR) and `pagination` (`totalRecords`, `currentPage`, `totalPages`).
* **CSV response:** `format=csv` or an exact `Accept: text/csv` request exports every row matching the filters.

### `GET /api/v1/calendar/holidays?year=2026&month=10`

Accessible by all authenticated employees (`POST` remains HR/Admin only). Returns calendar days for the requested month (or full year when `month` is omitted):

* Sundays are generated by the backend.
* Nationwide Indian central gazetted holidays come from the [India holidays API](https://api.dharun.dev/docs/holidays); regional holidays can be added manually.
* Factory holidays are read from the PostgreSQL `holidays` table.

Each item has `id`, `holidayDate`, `description`, `type` (`SUNDAY`, `NATIONAL`, or `MANUAL`), and `source`.

### `POST /api/v1/calendar/holidays`

*(HR/Admin only)* Creates a manual factory holiday. Duplicate dates return `409 Conflict`.

```json
{
  "holidayDate": "2026-10-24",
  "description": "Diwali"
}
```

### `GET /api/v1/attendance/leaves`

Returns leave records overlapping optional `startDate` / `endDate`, optional `status` (`PENDING`, `APPROVED`, `REJECTED`), `employeeCode`, `page`, and `limit`. Non-HR tokens are scoped strictly to their own `employeeCode`. Includes `status`, `reason`, `reviewedBy`, `reviewNote`, `reviewedAt`, and `createdAt`.

### `POST /api/v1/attendance/leaves`

Submits an employee leave request (`SICK`, `ANNUAL`, `CASUAL`, or `UNPAID`) with optional `reason`.

* When submitted by `EMPLOYEE` or `SUPERVISOR`, `status` is always created as **`PENDING`** for HR review (attendance sessions are untouched).
* When submitted by `HR_MANAGER` or `SUPER_ADMIN`, defaults to `APPROVED` (or honors `status: "PENDING"` if specified), converting overlapping `ABSENT` sessions to `ON_LEAVE` when approved.
* Overlapping non-rejected leave dates return `409 Conflict`.

```json
{
  "employeeCode": "EMP-9402",
  "startDate": "2026-12-15",
  "endDate": "2026-12-16",
  "leaveType": "CASUAL",
  "reason": "Family event"
}
```

### `PATCH /api/v1/attendance/leaves/:leaveId/review` *(New)*

*(HR/Admin only)* Approves or rejects a `PENDING` leave request. When `status` is set to `APPROVED`, overlapping `ABSENT` sessions in `attendance_sessions` are updated to `ON_LEAVE` atomically. Returns `409 Conflict` if the request was already reviewed.

* **Request Body:**
```json
{
  "status": "APPROVED",
  "reviewNote": "Approved by HR"
}
```

* **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
    "employeeCode": "EMP-9402",
    "status": "APPROVED",
    "reviewedBy": "EMP-HR-01",
    "reviewNote": "Approved by HR",
    "attendanceSessionsUpdated": 1
  },
  "message": "Leave request approved successfully"
}
```

### `DELETE /api/v1/attendance/leaves/:leaveId` *(New)*

*(Owner when `PENDING`, or HR/Admin)* Cancels/deletes a pending leave request. Non-HR owners cannot delete `APPROVED` or `REJECTED` records (`409 Conflict`).

### `GET /api/v1/payroll/summary` *(New)*

Calculates monthly salary estimates incorporating `PRESENT`, `HALF_DAY`, `ABSENT`, regular & overtime hours (`1.5x` multiplier), paid approved leaves (`ANNUAL`, `CASUAL`, `SICK`), and unpaid approved leaves (`UNPAID`).

* **Query Parameters:** `month` (`1..12`), `year` (`YYYY`), optional `employeeCode`, `departmentCode` (HR/Admin), `format=json|xlsx`.
* **Access & Scoping:**
  * `EMPLOYEE` / `SUPERVISOR`: returns only their own `summary` JSON (`403` if requesting another employee or `?format=xlsx`).
  * `HR_MANAGER` / `SUPER_ADMIN`: returns `summaries` across employees and supports `?format=xlsx` to download a multi-sheet summarized Excel workbook (`Payroll Summary` + `Leaves Detail`).

---

## 6. System Maintenance & Audit Module

### `POST /api/v1/attendance/sessions/:id/override`    Important HR manually operates

An active or closed attendance session is manually updated by HR.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Request Body:**

```json
{
  "checkInTime": "2026-10-07T08:00:00Z",
  "checkOutTime": "2026-10-07T17:00:00Z",
  "status": "PRESENT",
  "reason": "Employee forgotten clock-out confirmed by supervisor"
}

```

* **Response (200 OK):**

```json
{
  "success": true,
  "message": "Session overridden successfully"
}

```

* **Processing Rule:** An entry is generated in the audit ledger automatically. The `employeeCode` of the performing HR user is recorded.

### `GET /api/v1/attendance/sessions/:id/audit-log`   HR & admin modify only

The modification audit trail for a specific attendance session is retrieved.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Response (200 OK):**

```json
{
  "success": true,
  "data": [
    {
      "modifiedAt": "2026-10-08T09:15:00Z",
      "modifiedByEmployeeCode": "EMP-001",
      "reason": "Employee forgotten clock-out confirmed by supervisor",
      "previousCheckOutTime": null,
      "newCheckOutTime": "2026-10-07T17:00:00Z"
    }
  ]
}

```
