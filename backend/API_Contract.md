# API Contract Specification

This document defines the single source of truth for the Application Programming Interface (API). All endpoints use JSON for request and response payloads. Passive voice and Simple Technical English are used throughout this specification.

---

## Pre-Deployment & Testing Notes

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

## 3. Employee Management Module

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

---

## 4. HR Reporting & Leave Management Module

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

## 5. Attendance Session Management

### `POST /api/v1/attendance/manual`

An attendance session is created manually by HR or an administrator for a given employee and date.

* **Access**: Private (`SUPER_ADMIN`, `HR_MANAGER`)
* **Headers:** `Authorization: Bearer <TOKEN>`
* **Request Body:**

```json
{
  "employeeCode": "EMP-001",
  "date": "2026-10-07",
  "checkInTime": "2026-10-07T08:00:00Z",
  "checkOutTime": "2026-10-07T17:00:00Z",
  "status": "PRESENT"
}
```

* **Validation Rules:**
  - `employeeCode` must reference an existing employee.
  - `date` is optional and defaults to the current date. It must use the `YYYY-MM-DD` format.
  - `checkInTime` is required.
  - `checkOutTime` is optional and must not be earlier than `checkInTime`.
  - `status` is optional and must be one of `PRESENT`, `HALF_DAY`, `ABSENT`, `ON_LEAVE`, `IN_PROGRESS`, or `REQUIRES_HR_REVIEW`.

* **Response (201 Created):**

```json
{
  "statusCode": 201,
  "data": {
    "id": "7d1c2e3f-4a5b-6c7d-8e9f-0a1b2c3d4e5f",
    "employee_code": "EMP-001",
    "attendance_date": "2026-10-07",
    "source": "WEB",
    "check_in_time": "2026-10-07T08:00:00.000Z",
    "check_out_time": "2026-10-07T17:00:00.000Z",
    "total_regular_minutes": 480,
    "total_overtime_minutes": 60,
    "status": "PRESENT"
  },
  "message": "Attendance recorded successfully",
  "success": true
}
```

* **Processing Rule:** Regular minutes, overtime minutes, and status are calculated from the employee's assigned shift when `checkOutTime` is provided. Without `checkOutTime`, the session is stored with the `IN_PROGRESS` status.

### `PUT /api/v1/attendance/:sessionId`

An existing attendance session is updated by HR or an administrator.

* **Access**: Private (`SUPER_ADMIN`, `HR_MANAGER`)
* **Headers:** `Authorization: Bearer <TOKEN>`
* **Path Parameter:** `sessionId` — the attendance session identifier
* **Request Body:**

```json
{
  "status": "PRESENT",
  "checkInTime": "2026-10-07T08:00:00Z",
  "checkOutTime": "2026-10-07T17:00:00Z",
  "totalRegularMinutes": 480,
  "totalOvertimeMinutes": 60
}
```

* **Validation Rules:**
  - `sessionId` must reference an existing attendance session.
  - All body fields are optional, but at least one field must be provided.
  - `status` must be one of `PRESENT`, `HALF_DAY`, `ABSENT`, `ON_LEAVE`, `IN_PROGRESS`, or `REQUIRES_HR_REVIEW`.
  - `checkOutTime` must not be earlier than `checkInTime`.
  - `totalRegularMinutes` and `totalOvertimeMinutes` must be non-negative integers.

* **Response (200 OK):**

```json
{
  "statusCode": 200,
  "data": {
    "id": "7d1c2e3f-4a5b-6c7d-8e9f-0a1b2c3d4e5f",
    "employee_code": "EMP-001",
    "attendance_date": "2026-10-07",
    "check_in_time": "2026-10-07T08:00:00.000Z",
    "check_out_time": "2026-10-07T17:00:00.000Z",
    "total_regular_minutes": 480,
    "total_overtime_minutes": 60,
    "status": "PRESENT"
  },
  "message": "Attendance session updated successfully",
  "success": true
}
```

* **Processing Rule:** When either timestamp changes, regular minutes, overtime minutes, and status are recalculated from the employee's assigned shift unless those totals are explicitly supplied in the request.
