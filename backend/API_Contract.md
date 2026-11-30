# API Contract Specification

This document defines the single source of truth for the Application Programming Interface (API). All endpoints use JSON for request and response payloads, except multipart file uploads. Passive voice and Simple Technical English are used throughout this specification.

---

## Pre-Deployment & Testing Notes

> [!CAUTION]
> **Pre-Deployment Security Notice — Unprotected Endpoints & Secrets**
> - **Registration requires an authenticated HR Manager or Super Admin.** Use the one-time administrator bootstrap command for the first account.
> - **Hardware Token Secret**: The hardware terminal endpoints (`/api/v1/hardware/*`) require `HARDWARE_SECRET_TOKEN` in the backend environment. There is no fallback token; requests return `503` until it is configured.

> [!NOTE]
> **Initial Administrator Setup**
> Administrator credentials are not stored in this contract. Copy `.env.example` to `.env`, set the `BOOTSTRAP_ADMIN_*` values, then run `npm run db:seed-master`, `npm run db:migrate`, and `npm run db:bootstrap-admin` from the backend directory. The bootstrap command creates one `SUPER_ADMIN` only when no administrator exists.

---

## 1. Authentication & Security Module

### `POST /api/v1/auth/login`
Authentication is performed using employee credentials. A JSON Web Token (JWT) is returned upon success.

* **Request Body:**
```json
{
  "employeeCode": "YOUR_BOOTSTRAP_ADMIN_CODE",
  "password": "YOUR_BOOTSTRAP_ADMIN_PASSWORD"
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

### `POST /api/v1/auth/register`

* **Access**: Private (`HR_MANAGER`, `SUPER_ADMIN`); only a `SUPER_ADMIN` can create another `SUPER_ADMIN`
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
  "password": "YOUR_UNIQUE_PASSWORD_AT_LEAST_12_CHARACTERS"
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
  "newPassword": "YOUR_NEW_UNIQUE_PASSWORD_AT_LEAST_12_CHARACTERS"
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

Detailed profile information for a specific employee is retrieved.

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

### `POST /api/v1/employees/:employeeCode/biometrics`        Account should be made by HR before biometric

A facial image is uploaded. The 128-dimensional facial vector embedding is calculated on the server and stored in the database.

* **Headers:** `Authorization: Bearer <TOKEN>`, `Content-Type: multipart/form-data`
* **Form Data:** `image: <binary_file>`
* **Response (200 OK):**

```json
{
  "success": true,
  "message": "Biometric vector extracted and stored successfully"
}

```

### `DELETE /api/v1/employees/:employeeCode/biometrics`

Stored biometric vector data for an employee is deleted.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Response (200 OK):**

```json
{
  "success": true,
  "message": "Biometric vector deleted successfully"
}

```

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

A Web Portal or Mobile App attendance session is initialized. A camera frame is verified against stored vector data.

* **Headers:** `Authorization: Bearer <TOKEN>`, `Content-Type: multipart/form-data`
* **Form Data:** `image: <binary_jpeg>`, `source: "WEB" | "MOBILE"`, `clientIp: "192.168.10.45"`, `wifiBssid: "00:14:22:01:23:45"`, `locationLat: 18.52041`, `locationLng: 73.85672`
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

* **Response (200 OK):**

```json
{
  "success": true,
  "pingsProcessed": 1,
  "sessionStatus": "IN_PROGRESS"
}

```

* **Processing Rule:** Ping timestamps are validated against the server receipt time. Timestamps exceeding current server time are rejected with a `400 Bad Request` status.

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
    "status": "PRESENT"
  }
}

```

---

## 5. HR Reporting & Leave Management Module

### `GET /api/v1/attendance/live-status`   

Real-time attendance state across factory floors is retrieved.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "totalActiveEmployees": 142,
    "departments": [
      {
        "departmentCode": "DEPT-ASSM",
        "activeCount": 85
      }
    ]
  }
}

```

### `GET /api/v1/attendance/records`    pagination will be difficult be alert communicate with frontend developer   &  CSV format in pagination to apply or not? reserach

Paginated daily attendance logs are retrieved. Filters for `departmentCode`, date range, and `employeeCode` are available. If the `Accept: text/csv` header or `?format=csv` query parameter is supplied, a structured CSV file is returned for download.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Query Parameters:** `startDate=YYYY-MM-DD`, `endDate=YYYY-MM-DD`, `departmentCode=DEPT-ASSM`, `employeeCode=EMP-9402`, `page=1`, `limit=25`, `format=json|csv`
* **Pagination:** JSON responses are paginated. `limit` must be between 1 and 100. CSV exports all records matching the filters and is not paginated. CSV can be requested with `format=csv` or `Accept: text/csv`.
* **Response (200 OK - JSON Format):**

```json
{
  "success": true,
  "pagination": {
    "totalRecords": 7,
    "currentPage": 1,
    "totalPages": 7
  },
  "data": [
    {
      "sessionId": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      "employeeCode": "EMP-9402",
      "firstName": "Ramesh",
      "lastName": "Patel",
      "departmentCode": "DEPT-ASSM",
      "attendanceDate": "2026-10-07",
      "checkInTime": "2026-10-07T08:00:00Z",
      "checkOutTime": "2026-10-07T17:00:00Z",
      "totalRegularMinutes": 480,
      "totalOvertimeMinutes": 0,
      "status": "PRESENT"
    }
  ]
}

```

### `GET /api/v1/calendar/holidays`    HR will handle 

Public and factory-wide scheduled holidays are retrieved.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Response (200 OK):**

```json
{
  "success": true,
  "data": [
    {
      "id": "e3b0c442-98fc-1c14-9afb-f4c8996fb924",
      "holidayDate": "2026-10-24",
      "description": "Diwali"
    }
  ]
}

```

### `POST /api/v1/calendar/holidays`

A factory-wide holiday is registered.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Request Body:**

```json
{
  "holidayDate": "2026-10-24",
  "description": "Diwali"
}

```

* **Response (201 Created):**

```json
{
  "success": true,
  "message": "Holiday registered successfully"
}

```

### `POST /api/v1/attendance/leaves`  on Entry check date , change in table attendance session ,  Check two way communication 

Approved employee leave records are registered to prevent automated absence marking.

* **Headers:** `Authorization: Bearer <TOKEN>`
* **Request Body:**

```json
{
  "employeeCode": "EMP-9402",
  "startDate": "2026-10-10",
  "endDate": "2026-10-12",
  "leaveType": "SICK"
}

```

* **Response (201 Created):**

```json
{
  "success": true,
  "message": "Leave recorded successfully"
}

```

Leave dates are inclusive. The start date must be on or before the end date, the employee must be active, and date ranges may not overlap an existing leave for that employee.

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
