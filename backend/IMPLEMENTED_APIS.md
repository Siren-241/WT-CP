# Implemented APIs Guide (Phase 1 to Phase 4, Phase 6)

Comprehensive guide containing all completed endpoints for **Phase 1 (Authentication & Security)**, **Phase 2 (Master Data & Configuration)**, **Phase 3 (Employee & Biometric Management)**, **Phase 4 (Hardware Integration & Attendance Core)**, and **Phase 6 (System Maintenance & Audit)**, complete with sample requests, responses, and Postman testing instructions.

---

## Table of Contents

- [Base Configuration & Setup](#base-configuration--setup)
- [Phase 1: Authentication & Security Module](#phase-1-authentication--security-module)
  - [1. Health Check](#1-health-check)
  - [2. Register Employee](#2-register-employee)
  - [3. Login](#3-login)
  - [4. Refresh Access Token](#4-refresh-access-token)
  - [5. Get Current User Profile](#5-get-current-user-profile)
  - [6. Change Password](#6-change-password)
  - [7. Logout](#7-logout)
- [Phase 2: Master Data & Configuration Module](#phase-2-master-data--configuration-module)
  - [Departments Module](#departments-module)
    - [1. Create Department](#1-create-department)
    - [2. Get All Departments](#2-get-all-departments)
    - [3. Get Department by Code](#3-get-department-by-code)
    - [4. Update Department](#4-update-department)
    - [5. Delete Department](#5-delete-department)
  - [Shifts Module](#shifts-module)
    - [1. Create Shift](#1-create-shift)
    - [2. Get All Shifts](#2-get-all-shifts)
    - [3. Get Shift by ID](#3-get-shift-by-id)
    - [4. Update Shift](#4-update-shift)
    - [5. Delete Shift](#5-delete-shift)
  - [System Settings Module](#system-settings-module)
    - [1. Get System Settings](#1-get-system-settings)
    - [2. Update System Settings](#2-update-system-settings)
- [Phase 3: Employee & Biometric Management Module](#phase-3-employee--biometric-management-module)
  - [1. Create Employee](#1-create-employee)
  - [2. Get All Employees](#2-get-all-employees)
  - [3. Get Employee Profile by Code](#3-get-employee-profile-by-code)
  - [4. Update Employee Profile](#4-update-employee-profile)
  - [5. Upload Biometric Face Image](#5-upload-biometric-face-image)
  - [6. Delete Biometric Data](#6-delete-biometric-data)
- [Phase 4: Hardware Integration & Attendance Core Module](#phase-4-hardware-integration--attendance-core-module)
  - [Hardware Endpoints](#hardware-endpoints)
    - [1. Biometric Hardware Punch](#1-biometric-hardware-punch)
    - [2. Hardware Heartbeat](#2-hardware-heartbeat)
  - [Attendance Endpoints](#attendance-endpoints)
    - [1. Face Verification Check-In](#1-face-verification-check-in)
    - [2. High-Frequency Tracking Pings](#2-high-frequency-tracking-pings)
    - [3. Attendance Check-Out](#3-attendance-check-out)
- [Phase 6: System Maintenance & Audit Module](#phase-6-system-maintenance--audit-module)
  - [Attendance Session Override](#attendance-session-override)
  - [Attendance Session Audit Log](#attendance-session-audit-log)

---

## Base Configuration & Setup

* **Base URL**: `http://localhost:8000/api/v1`
* **Default Content-Type**: `application/json`
* **Authentication**: All protected endpoints require a Bearer token in the `Authorization` header:
  ```http
  Authorization: Bearer <YOUR_ACCESS_TOKEN>
  ```
  *(In Postman, go to the **Authorization** tab, select **Type: Bearer Token**, and paste your token).*

### Persistent Test Admin Credentials (DO NOT DELETE)
* **Employee Code**: `EMP-TEST-ADMIN`
* **Password**: `SecurePassword123!`
* **Role**: `SUPER_ADMIN`
* **Note**: Reserved for testing and automated evaluation. Do not delete or alter this record.

### Pre-Deployment Security Notice
> [!CAUTION]
> - `POST /api/v1/auth/register` is currently **unprotected (public)** for dev bootstrapping and initial seeding. **It MUST be changed before deployment** (either removed in favor of `POST /api/v1/employees` or protected with `verifyJWT` and `authorizeRoles(SUPER_ADMIN)`).
> - `HARDWARE_SECRET_TOKEN` must be rotated from the default dev fallback (`factory_hw_secret_key_2026`) in production via environment variables.

---

## Phase 1: Authentication & Security Module

### 1. Health Check
Check whether the server and database are healthy.

* **Method**: `GET`
* **URL**: `http://localhost:8000/api/v1/health`
* **Access**: Public
* **Headers**: None
* **Body**: None

#### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "uptime": 124.56,
    "timestamp": "2026-10-23T11:00:00.000Z"
  },
  "message": "Server is healthy and running",
  "success": true
}
```

---

### 2. Register Employee - endpoint only for dev and testing!!
Register a new employee with a specified role (`SUPER_ADMIN`, `HR_MANAGER`, `SUPERVISOR`, `EMPLOYEE`).

* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/auth/register`
* **Access**: Public (Development only — **MUST be removed before deployment**)
* **Headers**:
  ```http
  Content-Type: application/json
  ```
* **Request Body**:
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

#### Response (`201 Created`)
```json
{
  "statusCode": 201,
  "data": {
    "employeeCode": "EMP-HR-01",
    "firstName": "Jane",
    "lastName": "Smith",
    "email": "jane.smith@factory.com",
    "phone": "+919876543210",
    "role": "HR_MANAGER",
    "departmentCode": "DEPT-SYSADMIN",
    "shiftId": "a1b2c3d4-e5f6-7a8b-9c0d-e1f2a3b4c5d6",
    "baseSalary": "60000.00",
    "salaryType": "MONTHLY",
    "isActive": true
  },
  "message": "Employee registered successfully",
  "success": true
}
```

---

### 3. Login
Authenticate with employee code and password to receive JWT tokens.

* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/auth/login`
* **Access**: Public
* **Headers**:
  ```http
  Content-Type: application/json
  ```
* **Request Body**:
```json
{
  "employeeCode": "EMP-HR-01",
  "password": "SecurePassword123!"
}
```

#### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "employeeCode": "EMP-HR-01",
      "firstName": "Jane",
      "lastName": "Smith",
      "role": "HR_MANAGER"
    }
  },
  "message": "Login successful",
  "success": true
}
```

---

### 4. Refresh Access Token
Issue a new access token using a valid refresh token.

* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/auth/refresh-token`
* **Access**: Public
* **Headers**:
  ```http
  Content-Type: application/json
  ```
* **Request Body**:
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.newAccessToken..."
  },
  "message": "Access token refreshed successfully",
  "success": true
}
```

---

### 5. Get Current User Profile
Fetch profile details of the logged-in user.

* **Method**: `GET`
* **URL**: `http://localhost:8000/api/v1/auth/me`
* **Access**: Private (Any authenticated user)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  ```
* **Body**: None

#### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "employeeCode": "EMP-HR-01",
    "firstName": "Jane",
    "lastName": "Smith",
    "email": "jane.smith@factory.com",
    "phone": "+919876543210",
    "role": "HR_MANAGER",
    "departmentCode": "DEPT-SYSADMIN",
    "shiftId": "a1b2c3d4-e5f6-7a8b-9c0d-e1f2a3b4c5d6",
    "departmentName": "System Administration",
    "shiftName": "Admin Default"
  },
  "message": "Current user fetched successfully",
  "success": true
}
```

---

### 6. Change Password
Change account password.

* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/auth/change-password`
* **Access**: Private (Any authenticated user)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  Content-Type: application/json
  ```
* **Request Body**:
```json
{
  "currentPassword": "SecurePassword123!",
  "newPassword": "NewSecurePassword456!"
}
```

#### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": null,
  "message": "Password updated successfully",
  "success": true
}
```

---

### 7. Logout
Clear authentication session.

* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/auth/logout`
* **Access**: Private (Any authenticated user)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  ```
* **Body**: None

#### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": null,
  "message": "User logged out successfully",
  "success": true
}
```

---

## Phase 2: Master Data & Configuration Module

---

### Departments Module

#### 1. Create Department
* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/departments`
* **Access**: Private (`SUPER_ADMIN`, `HR_MANAGER`)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  Content-Type: application/json
  ```
* **Request Body**:
```json
{
  "departmentCode": "DEPT-ASSM",
  "name": "Assembly Floor",
  "isMobileEnabled": false
}
```

##### Response (`201 Created`)
```json
{
  "statusCode": 201,
  "data": {
    "departmentCode": "DEPT-ASSM",
    "name": "Assembly Floor",
    "isMobileEnabled": false
  },
  "message": "Department created successfully",
  "success": true
}
```

---

#### 2. Get All Departments
* **Method**: `GET`
* **URL**: `http://localhost:8000/api/v1/departments`
* **Access**: Private (All authenticated users)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  ```
* **Body**: None

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": [
    {
      "departmentCode": "DEPT-ASSM",
      "name": "Assembly Floor",
      "isMobileEnabled": false
    },
    {
      "departmentCode": "DEPT-SYSADMIN",
      "name": "System Administration",
      "isMobileEnabled": true
    }
  ],
  "message": "Departments retrieved successfully",
  "success": true
}
```

---

#### 3. Get Department by Code
* **Method**: `GET`
* **URL**: `http://localhost:8000/api/v1/departments/DEPT-ASSM`
* **Access**: Private (All authenticated users)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  ```
* **Body**: None

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "departmentCode": "DEPT-ASSM",
    "name": "Assembly Floor",
    "isMobileEnabled": false
  },
  "message": "Department retrieved successfully",
  "success": true
}
```

---

#### 4. Update Department
* **Method**: `PUT`
* **URL**: `http://localhost:8000/api/v1/departments/DEPT-ASSM`
* **Access**: Private (`SUPER_ADMIN`, `HR_MANAGER`)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  Content-Type: application/json
  ```
* **Request Body**:
```json
{
  "name": "Assembly Floor Alpha",
  "isMobileEnabled": true
}
```

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "departmentCode": "DEPT-ASSM",
    "name": "Assembly Floor Alpha",
    "isMobileEnabled": true
  },
  "message": "Department updated successfully",
  "success": true
}
```

---

#### 5. Delete Department
* **Method**: `DELETE`
* **URL**: `http://localhost:8000/api/v1/departments/DEPT-ASSM`
* **Access**: Private (`SUPER_ADMIN`, `HR_MANAGER`)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  ```
* **Body**: None

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "departmentCode": "DEPT-ASSM"
  },
  "message": "Department deleted successfully",
  "success": true
}
```

> **Note**: If employees are assigned to this department, deletion returns `400 Bad Request` to preserve relational integrity.

---

### Shifts Module

#### 1. Create Shift
* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/shifts`
* **Access**: Private (`SUPER_ADMIN`, `HR_MANAGER`)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  Content-Type: application/json
  ```
* **Request Body**:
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

##### Response (`201 Created`)
```json
{
  "statusCode": 201,
  "data": {
    "id": "b1a2c3d4-5678-4000-8000-000000000003",
    "shiftName": "General Day Shift",
    "scheduledDurationMinutes": 480
  },
  "message": "Shift created successfully",
  "success": true
}
```

---

#### 2. Get All Shifts
* **Method**: `GET`
* **URL**: `http://localhost:8000/api/v1/shifts`
* **Access**: Private (All authenticated users)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  ```
* **Body**: None

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": [
    {
      "id": "a1b2c3d4-e5f6-7a8b-9c0d-e1f2a3b4c5d6",
      "shiftName": "Admin Default",
      "startTime": "09:00:00",
      "endTime": "17:00:00",
      "scheduledDurationMinutes": 480,
      "breakDurationMinutes": 60,
      "gracePeriodMinutes": 15,
      "otLimitBufferMinutes": 30
    },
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
  ],
  "message": "Shifts retrieved successfully",
  "success": true
}
```

---

#### 3. Get Shift by ID
* **Method**: `GET`
* **URL**: `http://localhost:8000/api/v1/shifts/<SHIFT_ID>`
* **Access**: Private (All authenticated users)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  ```
* **Body**: None

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "id": "b1a2c3d4-5678-4000-8000-000000000003",
    "shiftName": "General Day Shift",
    "startTime": "08:00:00",
    "endTime": "17:00:00",
    "scheduledDurationMinutes": 480,
    "breakDurationMinutes": 60,
    "gracePeriodMinutes": 15,
    "otLimitBufferMinutes": 30
  },
  "message": "Shift retrieved successfully",
  "success": true
}
```

---

#### 4. Update Shift
* **Method**: `PUT`
* **URL**: `http://localhost:8000/api/v1/shifts/<SHIFT_ID>`
* **Access**: Private (`SUPER_ADMIN`, `HR_MANAGER`)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  Content-Type: application/json
  ```
* **Request Body**:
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

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "id": "b1a2c3d4-5678-4000-8000-000000000003",
    "shiftName": "Updated Day Shift"
  },
  "message": "Shift updated successfully",
  "success": true
}
```

---

#### 5. Delete Shift
* **Method**: `DELETE`
* **URL**: `http://localhost:8000/api/v1/shifts/<SHIFT_ID>`
* **Access**: Private (`SUPER_ADMIN`, `HR_MANAGER`)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  ```
* **Body**: None

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "id": "b1a2c3d4-5678-4000-8000-000000000003",
    "shiftName": "Updated Day Shift"
  },
  "message": "Shift deleted successfully",
  "success": true
}
```

---

### System Settings Module

#### 1. Get System Settings
Retrieve global system parameters (mobile attendance toggle, network allowlists, geofencing coordinates, and data retention).

* **Method**: `GET`
* **URL**: `http://localhost:8000/api/v1/settings`
* **Access**: Private (All authenticated users)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  ```
* **Body**: None

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "mobileAttendanceEnabled": false,
    "allowedWifiSsids": ["Factory_Industrial_Corp"],
    "allowedWifiBssids": ["00:14:22:01:23:45"],
    "allowedIpSubnets": ["192.168.10.0/24"],
    "geofenceLatitude": 18.5204,
    "geofenceLongitude": 73.8567,
    "geofenceRadiusMeters": 150,
    "retentionPeriodDays": 90
  },
  "message": "System settings retrieved successfully",
  "success": true
}
```

---

#### 2. Update System Settings
Modify global system parameters. Strictly restricted to `SUPER_ADMIN`.

* **Method**: `PUT`
* **URL**: `http://localhost:8000/api/v1/settings`
* **Access**: Private (`SUPER_ADMIN` only)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  Content-Type: application/json
  ```
* **Request Body**:
```json
{
  "mobileAttendanceEnabled": true,
  "allowedWifiSsids": [
    "Factory_Industrial_Corp",
    "Factory_Guest_Office"
  ],
  "allowedWifiBssids": [
    "00:14:22:01:23:45"
  ],
  "allowedIpSubnets": [
    "192.168.10.0/24"
  ],
  "geofenceLatitude": 18.5204,
  "geofenceLongitude": 73.8567,
  "geofenceRadiusMeters": 200,
  "retentionPeriodDays": 90
}
```

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": null,
  "message": "System settings updated successfully",
  "success": true
}
```

> **Access Control**: Calling this endpoint with `HR_MANAGER` or `EMPLOYEE` tokens returns `403 Forbidden`:
> ```json
> {
>   "success": false,
>   "message": "Role 'HR_MANAGER' is not authorized to access this resource",
>   "errors": []
> }
> ```

---

## Phase 3: Employee & Biometric Management Module

### 1. Create Employee
Provision a new employee record with role, department, shift assignment, and credentials.

* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/employees`
* **Access**: Private (`SUPER_ADMIN`, `HR_MANAGER`)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  Content-Type: application/json
  ```
* **Request Body**:
```json
{
  "employeeCode": "EMP-9402",
  "firstName": "Saksham",
  "lastName": "Sharma",
  "email": "saksham.sharma@factory.com",
  "phone": "+919876543210",
  "role": "EMPLOYEE",
  "departmentCode": "DEPT-SYSADMIN",
  "shiftId": "a1b2c3d4-e5f6-7a8b-9c0d-e1f2a3b4c5d6",
  "baseSalary": 75000.00,
  "salaryType": "MONTHLY",
  "password": "NewSecurePassword456"
}
```

#### Response (`201 Created`)
```json
{
  "statusCode": 201,
  "data": {
    "employeeCode": "EMP-9402",
    "firstName": "Saksham",
    "lastName": "Sharma"
  },
  "message": "Employee created successfully",
  "success": true
}
```

---

### 2. Get All Employees
Retrieve a paginated list of employees with optional query filters.

* **Method**: `GET`
* **URL**: `http://localhost:8000/api/v1/employees?page=1&limit=50&departmentCode=DEPT-SYSADMIN&isActive=true&hardwareAssigned=false`
* **Access**: Private (All authenticated users)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  ```

#### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": [
    {
      "employeeCode": "EMP-9402",
      "firstName": "Saksham",
      "lastName": "Sharma",
      "departmentCode": "DEPT-SYSADMIN",
      "isActive": true
    }
  ],
  "message": "Employees retrieved successfully",
  "success": true,
  "pagination": {
    "totalRecords": 1,
    "currentPage": 1,
    "totalPages": 1
  }
}
```

---

### 3. Get Employee Profile by Code
Retrieve complete employee profile details including biometric enrollment status.

* **Method**: `GET`
* **URL**: `http://localhost:8000/api/v1/employees/EMP-9402`
* **Access**: Private (All authenticated users)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  ```

#### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "employeeCode": "EMP-9402",
    "firstName": "Saksham",
    "lastName": "Sharma",
    "email": "saksham.sharma@factory.com",
    "phone": "+919876543210",
    "role": "EMPLOYEE",
    "departmentCode": "DEPT-SYSADMIN",
    "shiftId": "a1b2c3d4-e5f6-7a8b-9c0d-e1f2a3b4c5d6",
    "baseSalary": "75000.00",
    "salaryType": "MONTHLY",
    "isActive": true,
    "hasBiometricData": true
  },
  "message": "Employee retrieved successfully",
  "success": true
}
```

---

### 4. Update Employee Profile
Update employee profile fields or deactivate an employee account (`isActive: false`).

* **Method**: `PUT`
* **URL**: `http://localhost:8000/api/v1/employees/EMP-9402`
* **Access**: Private (`SUPER_ADMIN`, `HR_MANAGER`)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  Content-Type: application/json
  ```
* **Request Body**:
```json
{
  "firstName": "Saksham",
  "lastName": "Sharma",
  "phone": "+919999888877",
  "baseSalary": 80000.00,
  "isActive": true
}
```

#### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": null,
  "message": "Employee profile updated successfully",
  "success": true
}
```

---

### 5. Upload Biometric Face Image
Upload a reference portrait image for facial biometric template extraction and storage in PostgreSQL vector format.

* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/employees/EMP-9402/biometrics`
* **Access**: Private (`SUPER_ADMIN`, `HR_MANAGER`)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  Content-Type: multipart/form-data
  ```
* **Body**: `form-data` with key `image` (File: JPEG/PNG/WebP, max 5MB)

#### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": null,
  "message": "Biometric vector extracted and stored successfully",
  "success": true
}
```

---

### 6. Delete Biometric Data
Delete stored biometric template vector for an employee.

* **Method**: `DELETE`
* **URL**: `http://localhost:8000/api/v1/employees/EMP-9402/biometrics`
* **Access**: Private (`SUPER_ADMIN`, `HR_MANAGER`)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  ```

#### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": null,
  "message": "Biometric vector deleted successfully",
  "success": true
}
```

---

## Phase 4: Hardware Integration & Attendance Core Module

### Hardware Endpoints

#### 1. Biometric Hardware Punch
Receive hardware punch events from biometric terminals or terminal simulators. Enforces debouncing (5 min), channel collision rejection (`409 Conflict`), night shift matching (14 hr window), and early arrival truncation.

* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/hardware/biometric-punch`
* **Access**: Hardware Terminal (Requires `X-Hardware-Token`)
* **Headers**:
  ```http
  X-Hardware-Token: factory_hw_secret_key_2026
  Content-Type: application/json
  ```
* **Request Body (Check-in)**:
```json
{
  "employeeCode": "EMP-9402",
  "verificationType": "FACE",
  "verified": true,
  "eventType": "CHECK_IN",
  "timestamp": "2026-10-07T08:00:00Z"
}
```

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "sessionId": "bc12328e-9ed2-4ab3-9591-09e6ddcff61c"
  },
  "message": "Punch recorded successfully",
  "success": true
}
```

* **Request Body (Check-out)**:
```json
{
  "employeeCode": "EMP-9402",
  "verificationType": "FACE",
  "verified": true,
  "eventType": "CHECK_OUT",
  "timestamp": "2026-10-07T17:00:00Z"
}
```

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "sessionId": "bc12328e-9ed2-4ab3-9591-09e6ddcff61c"
  },
  "message": "Punch recorded successfully",
  "success": true
}
```

---

#### 2. Hardware Heartbeat
Periodic operational heartbeat signal transmitted from physical terminals.

* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/hardware/heartbeat`
* **Access**: Hardware Terminal (Requires `X-Hardware-Token`)
* **Headers**:
  ```http
  X-Hardware-Token: factory_hw_secret_key_2026
  Content-Type: application/json
  ```
* **Request Body**:
```json
{
  "terminalId": "TERM-FL1-01",
  "status": "ONLINE",
  "timestamp": "2026-10-07T08:00:00Z"
}
```

##### Response (`200 OK`)
```json
{
  "success": true
}
```

---

### Attendance Endpoints

#### 1. Face Verification Check-In
Initialize a Web Portal or Mobile App attendance session by verifying camera face frame against the stored vector embedding. Enforces company policy, network subnet/Wi-Fi checks, geofence location validation, and early arrival truncation.

* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/attendance/verify-face`
* **Access**: Private (Authenticated Employee)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  Content-Type: multipart/form-data
  ```
* **Form Data**:
  - `image`: Camera frame binary (JPEG/PNG/WebP)
  - `source`: `"WEB"` or `"MOBILE"`
  - `clientIp`: `"192.168.10.45"` (optional)
  - `wifiBssid`: `"00:14:22:01:23:45"` (optional)
  - `locationLat`: `18.52041` (required when a geofence is configured)
  - `locationLng`: `73.85672` (required when a geofence is configured)

> **Geofence Rule**: If `geofenceLatitude` and `geofenceLongitude` are configured, the employee's `locationLat`/`locationLng` must be within `geofenceRadiusMeters` (default `150`). Missing or invalid coordinates return `400 Bad Request`; coordinates outside the radius return `403 Forbidden`. If no geofence is configured, the check is skipped.

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "sessionId": "a1e53f76-be3e-47cf-bfb0-1cb108fab564",
    "checkInTime": "2026-10-25T09:00:00.000Z",
    "status": "IN_PROGRESS"
  },
  "message": "Attendance session initialized successfully",
  "success": true,
  "matched": true,
  "confidenceScore": 0.94
}
```

---

#### 2. High-Frequency Tracking Pings
Ingest live keep-alive pings (array of 1) or cached offline recovery pings (array up to 50). Future timestamps are strictly rejected (`400 Bad Request`).

* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/attendance/ping`
* **Access**: Private (Session Owner Employee)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  Content-Type: application/json
  ```
* **Request Body**:
```json
{
  "sessionId": "a1e53f76-be3e-47cf-bfb0-1cb108fab564",
  "pings": [
    {
      "recordedAt": "2026-10-25T09:15:00Z",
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

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": null,
  "message": "Pings processed successfully",
  "success": true,
  "pingsProcessed": 1,
  "sessionStatus": "IN_PROGRESS"
}
```

---

#### 3. Attendance Check-Out
Manually terminate active Web or Mobile attendance session. Executes automatic regular hours and overtime calculation according to employee shift parameters.

* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/attendance/check-out`
* **Access**: Private (Session Owner Employee)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  Content-Type: application/json
  ```
* **Request Body**:
```json
{
  "sessionId": "a1e53f76-be3e-47cf-bfb0-1cb108fab564"
}
```

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": {
    "checkOutTime": "2026-10-25T17:00:00.000Z",
    "totalRegularMinutes": 480,
    "totalOvertimeMinutes": 0,
    "status": "PRESENT"
  },
  "message": "Check-out recorded successfully",
  "success": true
}
```

---

## Phase 6: System Maintenance & Audit Module

### Attendance Session Override
Manually override an active or closed attendance session. An audit ledger entry is created automatically within the same database transaction, recording the acting HR/Admin employee code.

* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/attendance/sessions/:id/override`
* **Access**: Private (`SUPER_ADMIN`, `HR_MANAGER`)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  Content-Type: application/json
  ```
* **Request Body**:
```json
{
  "checkInTime": "2026-10-07T08:00:00Z",
  "checkOutTime": "2026-10-07T17:00:00Z",
  "status": "PRESENT",
  "reason": "Employee forgotten clock-out confirmed by supervisor"
}
```

**Validation Rules:**
- `reason` is required and must be non-empty.
- At least one of `checkInTime`, `checkOutTime`, or `status` is required.
- `status` must be a valid attendance status.
- `checkOutTime` cannot be earlier than `checkInTime`.
- Regular/overtime minutes are recalculated from the overridden times using the employee's shift.

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": null,
  "message": "Session overridden successfully",
  "success": true
}
```

---

### Attendance Session Audit Log
Retrieve the manual modification audit trail for a specific attendance session, newest first.

* **Method**: `GET`
* **URL**: `http://localhost:8000/api/v1/attendance/sessions/:id/audit-log`
* **Access**: Private (`SUPER_ADMIN`, `HR_MANAGER`)
* **Headers**:
  ```http
  Authorization: Bearer <TOKEN>
  ```

##### Response (`200 OK`)
```json
{
  "statusCode": 200,
  "data": [
    {
      "modifiedAt": "2026-10-08T09:15:00.000Z",
      "modifiedByEmployeeCode": "EMP-001",
      "reason": "Employee forgotten clock-out confirmed by supervisor",
      "previousCheckInTime": "2026-10-07T08:00:00.000Z",
      "newCheckInTime": "2026-10-07T08:00:00.000Z",
      "previousCheckOutTime": null,
      "newCheckOutTime": "2026-10-07T17:00:00.000Z",
      "previousStatus": "IN_PROGRESS",
      "newStatus": "PRESENT"
    }
  ],
  "message": "Session audit log retrieved successfully",
  "success": true
}
```

