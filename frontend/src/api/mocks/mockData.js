import {
  FACTORY_DEPARTMENTS,
  FACTORY_SHIFTS,
  normalizeDepartmentCode,
  normalizeShiftCode,
  getDepartmentName,
} from '@config/factoryConfig';

export const INITIAL_DEPARTMENTS = FACTORY_DEPARTMENTS.map((d) => ({
  id: d.id,
  name: d.name,
  code: d.department_code,
  manager: d.manager,
  employeeCount: 0,
  description: d.description,
  location: d.location,
  allow_mobile_punch: d.allow_mobile_punch,
}));

export const INITIAL_SHIFTS = FACTORY_SHIFTS.map((s) => ({
  id: s.id,
  title: s.name,
  name: s.name,
  shift_code: s.shift_code,
  startTime: s.startTime,
  endTime: s.endTime,
  description: s.description,
  breakDurationMins: s.breakDurationMins,
  overtimeBufferMins: s.overtimeBufferMins,
  maxOtHours: s.maxOtHours,
  status: s.status,
  capacity: 50,
  assignees: [],
}));

export const INITIAL_EMPLOYEES = [
  { id: 'emp-101', name: 'Amara Vance', email: 'amara.vance@factory.internal', department: 'Factory Department', department_code: 'FACTORY', role: 'Robotics Technician', shift_id: 'MORN', status: 'ACTIVE', phone: '+1 555-0142', joinDate: '2023-04-15' },
  { id: 'emp-102', name: 'Liam O’Connor', email: 'liam.oc@factory.internal', department: 'Factory Department', department_code: 'FACTORY', role: 'CNC Lead Machinist', shift_id: 'MORN', status: 'ACTIVE', phone: '+1 555-0187', joinDate: '2022-09-01' },
  { id: 'emp-103', name: 'Sarah Miller', email: 'sarah.hr@factory.internal', department: 'HR Department', department_code: 'HR', role: 'HR & People Operations Manager', shift_id: 'GEN', status: 'ACTIVE', phone: '+1 555-0129', joinDate: '2021-03-10' },
  { id: 'emp-104', name: 'Alex Johnson', email: 'alex.admin@factory.internal', department: 'IT Department', department_code: 'IT', role: 'Super Admin & Plant Engineer', shift_id: 'GEN', status: 'ACTIVE', phone: '+1 555-0199', joinDate: '2020-01-12' },
  { id: 'emp-105', name: 'Elena Rostova', email: 'elena.r@factory.internal', department: 'Factory Department', department_code: 'FACTORY', role: 'Lead QA Inspector', shift_id: 'MORN', status: 'ACTIVE', phone: '+1 555-0174', joinDate: '2023-01-20' },
  { id: 'emp-106', name: 'Marcus Brody', email: 'marcus.b@factory.internal', department: 'Factory Department', department_code: 'FACTORY', role: 'Operations Superintendent', shift_id: 'MORN', status: 'ACTIVE', phone: '+1 555-0111', joinDate: '2019-11-05' },
  { id: 'emp-107', name: 'Chloe Dubois', email: 'chloe.d@factory.internal', department: 'Factory Department', department_code: 'FACTORY', role: 'Wiring Harness Specialist', shift_id: 'MORN', status: 'ACTIVE', phone: '+1 555-0125', joinDate: '2024-02-01' },
  { id: 'emp-108', name: 'Carlos Rivera', email: 'carlos.r@factory.internal', department: 'Factory Department', department_code: 'FACTORY', role: 'Fulfillment Supervisor', shift_id: 'EVE', status: 'ACTIVE', phone: '+1 555-0138', joinDate: '2022-06-18' },
  { id: 'emp-109', name: 'Priya Sharma', email: 'priya.s@factory.internal', department: 'IT Department', department_code: 'IT', role: 'Quality Systems Specialist', shift_id: 'EVE', status: 'ACTIVE', phone: '+1 555-0155', joinDate: '2023-08-11' },
  { id: 'emp-110', name: 'Tariq Al-Mansoor', email: 'tariq.m@factory.internal', department: 'Factory Department', department_code: 'FACTORY', role: 'Heavy Forklift Operator', shift_id: 'EVE', status: 'ON_LEAVE', phone: '+1 555-0163', joinDate: '2022-06-18' },
  { id: 'emp-111', name: 'Zara Novak', email: 'zara.n@factory.internal', department: 'IT Department', department_code: 'IT', role: 'High-Voltage & Automation Engineer', shift_id: 'GEN', status: 'ACTIVE', phone: '+1 555-0193', joinDate: '2024-05-10' },
  { id: 'emp-112', name: 'David Kim', email: 'david.k@factory.internal', department: 'Factory Department', department_code: 'FACTORY', role: 'Automated Press Operator', shift_id: 'EVE', status: 'TERMINATED', phone: '+1 555-0182', joinDate: '2021-07-22' },
];

// Populate initial assignees for shifts
INITIAL_SHIFTS.forEach((sh) => {
  sh.assignees = INITIAL_EMPLOYEES.filter(
    (e) => normalizeShiftCode(e.shift_id) === sh.shift_code
  ).map((e) => e.id);
  sh.assignedEmployeeIds = sh.assignees;
});

// Populate initial counts for departments
INITIAL_DEPARTMENTS.forEach((dept) => {
  dept.employeeCount = INITIAL_EMPLOYEES.filter(
    (e) => normalizeDepartmentCode(e.department_code || e.department) === dept.code
  ).length;
});
