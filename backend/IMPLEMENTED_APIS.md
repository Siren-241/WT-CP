# Implemented APIs Guide (Phase 1 & Phase 2)

Comprehensive guide containing all completed endpoints for **Phase 1 (Authentication & Security)** and **Phase 2 (Master Data & Configuration)**, complete with sample requests, responses, and Postman testing instructions.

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

---

## Base Configuration & Setup

* **Base URL**: `http://localhost:8000/api/v1`
* **Default Content-Type**: `application/json`
* **Authentication**: All protected endpoints require a Bearer token in the `Authorization` header:
  ```http
  Authorization: Bearer <YOUR_ACCESS_TOKEN>
  ```
  *(In Postman, go to the **Authorization** tab, select **Type: Bearer Token**, and paste your token).*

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

### 2. Register Employee
Register a new employee with a specified role (`SUPER_ADMIN`, `HR_MANAGER`, `SUPERVISOR`, `EMPLOYEE`).

* **Method**: `POST`
* **URL**: `http://localhost:8000/api/v1/auth/register`
* **Access**: Public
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
