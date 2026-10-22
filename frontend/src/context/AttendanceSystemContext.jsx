import { createContext, useContext, useState, useEffect } from 'react';

const AttendanceSystemContext = createContext(null);

const STORAGE_KEY = 'factory_attendance_settings';

export const INITIAL_DEPARTMENTS_DATA = [
  { id: 'dept-1', department_code: 'PROD-LINE-A', name: 'Assembly Line Alpha', manager: 'Marcus Brody', employeeCount: 142, allow_mobile_punch: false, location: 'Building 1 - Bay A' },
  { id: 'dept-2', department_code: 'PROD-LINE-B', name: 'Machining Line Beta', manager: 'Liam O’Connor', employeeCount: 88, allow_mobile_punch: false, location: 'Building 1 - Bay B' },
  { id: 'dept-3', department_code: 'LOG-WH', name: 'Logistics & Warehousing', manager: 'Carlos Rivera', employeeCount: 45, allow_mobile_punch: true, location: 'Logistics Terminal D' },
  { id: 'dept-4', department_code: 'QA-LAB', name: 'Quality Assurance & Testing', manager: 'Elena Rostova', employeeCount: 26, allow_mobile_punch: false, location: 'Clean Room Lab 3' },
  { id: 'dept-5', department_code: 'MAINT-ENG', name: 'Facility & Equipment Maintenance', manager: 'Zara Novak', employeeCount: 23, allow_mobile_punch: true, location: 'Workshop Hub 2' },
  { id: 'dept-6', department_code: 'HR-ADMIN', name: 'Human Resources & Plant Admin', manager: 'Sarah Miller', employeeCount: 18, allow_mobile_punch: true, location: 'Admin Annex' },
];

export const INITIAL_SHIFTS_DATA = [
  {
    id: 'sh-1',
    shift_code: 'SH-01-MORN',
    name: 'Shift Alpha (Morning)',
    startTime: '06:00',
    endTime: '14:30',
    breakDurationMins: 45,
    overtimeBufferMins: 15,
    maxOtHours: 4,
    activeWorkers: 142,
    status: 'ACTIVE',
  },
  {
    id: 'sh-2',
    shift_code: 'SH-02-EVE',
    name: 'Shift Beta (Evening)',
    startTime: '14:00',
    endTime: '22:30',
    breakDurationMins: 45,
    overtimeBufferMins: 15,
    maxOtHours: 3,
    activeWorkers: 98,
    status: 'ACTIVE',
  },
  {
    id: 'sh-3',
    shift_code: 'SH-03-NIGHT',
    name: 'Shift Gamma (Night Graveyard)',
    startTime: '22:00',
    endTime: '06:30',
    breakDurationMins: 45,
    overtimeBufferMins: 20,
    maxOtHours: 4,
    activeWorkers: 49,
    status: 'ACTIVE',
  },
  {
    id: 'sh-4',
    shift_code: 'SH-GEN-DAY',
    name: 'General Day Office',
    startTime: '09:00',
    endTime: '18:00',
    breakDurationMins: 60,
    overtimeBufferMins: 30,
    maxOtHours: 2,
    activeWorkers: 53,
    status: 'ACTIVE',
  },
];

export const INITIAL_FACTORY_EMPLOYEES = [
  { id: 'emp-101', employee_code: 'EMP-0101', name: 'Amara Vance', email: 'amara.v@factory.internal', phone: '+1 555-0142', department_code: 'PROD-LINE-A', shift_id: 'SH-01-MORN', role: 'Robotics Technician', salary_type: 'Hourly', base_salary: 28.50, status: 'ACTIVE' },
  { id: 'emp-102', employee_code: 'EMP-0102', name: 'Liam O’Connor', email: 'liam.oc@factory.internal', phone: '+1 555-0187', department_code: 'PROD-LINE-B', shift_id: 'SH-01-MORN', role: 'CNC Lead Machinist', salary_type: 'Hourly', base_salary: 31.00, status: 'ACTIVE' },
  { id: 'emp-103', employee_code: 'EMP-0103', name: 'Sarah Miller', email: 'sarah.hr@factory.internal', phone: '+1 555-0129', department_code: 'HR-ADMIN', shift_id: 'SH-GEN-DAY', role: 'HR Plant Manager', salary_type: 'Monthly', base_salary: 7500.00, status: 'ACTIVE' },
  { id: 'emp-104', employee_code: 'EMP-0104', name: 'Alex Johnson', email: 'alex.admin@factory.internal', phone: '+1 555-0199', department_code: 'MAINT-ENG', shift_id: 'SH-GEN-DAY', role: 'Plant Security & Safety Director', salary_type: 'Monthly', base_salary: 8400.00, status: 'ACTIVE' },
  { id: 'emp-105', employee_code: 'EMP-0105', name: 'Elena Rostova', email: 'elena.r@factory.internal', phone: '+1 555-0174', department_code: 'QA-LAB', shift_id: 'SH-01-MORN', role: 'Senior Metrology Inspector', salary_type: 'Monthly', base_salary: 6200.00, status: 'ACTIVE' },
  { id: 'emp-106', employee_code: 'EMP-0106', name: 'Marcus Brody', email: 'marcus.b@factory.internal', phone: '+1 555-0111', department_code: 'PROD-LINE-A', shift_id: 'SH-01-MORN', role: 'Assembly Shift Supervisor', salary_type: 'Monthly', base_salary: 6800.00, status: 'ACTIVE' },
  { id: 'emp-107', employee_code: 'EMP-0107', name: 'Carlos Rivera', email: 'carlos.r@factory.internal', phone: '+1 555-0138', department_code: 'LOG-WH', shift_id: 'SH-02-EVE', role: 'Fulfillment Supervisor', salary_type: 'Monthly', base_salary: 5800.00, status: 'ACTIVE' },
  { id: 'emp-108', employee_code: 'EMP-0108', name: 'Priya Sharma', email: 'priya.s@factory.internal', phone: '+1 555-0155', department_code: 'QA-LAB', shift_id: 'SH-02-EVE', role: 'Quality Audit Specialist', salary_type: 'Hourly', base_salary: 27.00, status: 'ACTIVE' },
  { id: 'emp-109', employee_code: 'EMP-0109', name: 'Tariq Al-Mansoor', email: 'tariq.m@factory.internal', phone: '+1 555-0163', department_code: 'LOG-WH', shift_id: 'SH-03-NIGHT', role: 'Heavy Forklift Operator', salary_type: 'Hourly', base_salary: 24.50, status: 'ON_LEAVE' },
  { id: 'emp-110', employee_code: 'EMP-0110', name: 'Zara Novak', email: 'zara.n@factory.internal', phone: '+1 555-0193', department_code: 'MAINT-ENG', shift_id: 'SH-03-NIGHT', role: 'High-Voltage Electrician', salary_type: 'Hourly', base_salary: 34.00, status: 'ACTIVE' },
  { id: 'emp-111', employee_code: 'EMP-0111', name: 'David Kim', email: 'david.k@factory.internal', phone: '+1 555-0182', department_code: 'PROD-LINE-B', shift_id: 'SH-02-EVE', role: 'Automated Press Operator', salary_type: 'Hourly', base_salary: 26.00, status: 'TERMINATED' },
  { id: 'emp-112', employee_code: 'EMP-0112', name: 'Chloe Dubois', email: 'chloe.d@factory.internal', phone: '+1 555-0125', department_code: 'PROD-LINE-A', shift_id: 'SH-01-MORN', role: 'Wiring Harness Specialist', salary_type: 'Hourly', base_salary: 25.00, status: 'ACTIVE' },
];

export const INITIAL_RECENT_CHECKINS = [
  { id: 'chk-1', employee_code: 'EMP-0101', name: 'Amara Vance', department_code: 'PROD-LINE-A', shift: 'Shift Alpha (Morning)', time: '05:52 AM', source: 'Hardware RFID', terminal: 'Turnstile Gate #1', status: 'ON_TIME', isOvertime: false },
  { id: 'chk-2', employee_code: 'EMP-0102', name: 'Liam O’Connor', department_code: 'PROD-LINE-B', shift: 'Shift Alpha (Morning)', time: '05:58 AM', source: 'Biometric Scanner', terminal: 'Bay B Entry Scanner', status: 'ON_TIME', isOvertime: false },
  { id: 'chk-3', employee_code: 'EMP-0106', name: 'Marcus Brody', department_code: 'PROD-LINE-A', shift: 'Shift Alpha (Morning)', time: '06:04 AM', source: 'Hardware RFID', terminal: 'Main Factory Gate', status: 'ON_TIME', isOvertime: false },
  { id: 'chk-4', employee_code: 'EMP-0112', name: 'Chloe Dubois', department_code: 'PROD-LINE-A', shift: 'Shift Alpha (Morning)', time: '06:18 AM', source: 'Hardware RFID', terminal: 'Turnstile Gate #2', status: 'LATE', isOvertime: false },
  { id: 'chk-5', employee_code: 'EMP-0107', name: 'Carlos Rivera', department_code: 'LOG-WH', shift: 'Shift Beta (Evening)', time: '08:45 AM', source: 'Mobile GPS', terminal: 'Geofence Tag (Dock 4)', status: 'ON_TIME', isOvertime: false },
  { id: 'chk-6', employee_code: 'EMP-0110', name: 'Zara Novak', department_code: 'MAINT-ENG', shift: 'Shift Gamma (Night)', time: '07:15 AM', source: 'Hardware RFID', terminal: 'Workshop Terminal #1', status: 'OVERTIME', isOvertime: true },
  { id: 'chk-7', employee_code: 'EMP-0105', name: 'Elena Rostova', department_code: 'QA-LAB', shift: 'Shift Alpha (Morning)', time: '08:55 AM', source: 'Biometric Scanner', terminal: 'Lab Airlock 3', status: 'ON_TIME', isOvertime: false },
  { id: 'chk-8', employee_code: 'EMP-0108', name: 'Priya Sharma', department_code: 'QA-LAB', shift: 'Shift Beta (Evening)', time: '09:12 AM', source: 'Biometric Scanner', terminal: 'Lab Airlock 1', status: 'LATE', isOvertime: false },
  { id: 'chk-9', employee_code: 'EMP-0109', name: 'Tariq Al-Mansoor', department_code: 'LOG-WH', shift: 'Shift Gamma (Night)', time: '10:00 PM', source: 'Hardware RFID', terminal: 'Warehouse Dock #2', status: 'ON_TIME', isOvertime: false },
];

export function AttendanceSystemProvider({ children }) {
  // Global Mobile Attendance Killswitch
  const [mobileKillswitchActive, setMobileKillswitchActive] = useState(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_killswitch`);
      return saved === 'true';
    } catch {
      return false;
    }
  });

  const [departments, setDepartments] = useState(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_depts`);
      return saved ? JSON.parse(saved) : INITIAL_DEPARTMENTS_DATA;
    } catch {
      return INITIAL_DEPARTMENTS_DATA;
    }
  });

  const [shifts, setShifts] = useState(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_shifts`);
      return saved ? JSON.parse(saved) : INITIAL_SHIFTS_DATA;
    } catch {
      return INITIAL_SHIFTS_DATA;
    }
  });

  const [employees, setEmployees] = useState(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_emps`);
      return saved ? JSON.parse(saved) : INITIAL_FACTORY_EMPLOYEES;
    } catch {
      return INITIAL_FACTORY_EMPLOYEES;
    }
  });

  const [recentCheckins, setRecentCheckins] = useState(INITIAL_RECENT_CHECKINS);

  // System stats
  const [hardwareOnline] = useState(true);
  const [geofenceRadius, setGeofenceRadius] = useState(150);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_killswitch`, String(mobileKillswitchActive));
  }, [mobileKillswitchActive]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_depts`, JSON.stringify(departments));
  }, [departments]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_shifts`, JSON.stringify(shifts));
  }, [shifts]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_emps`, JSON.stringify(employees));
  }, [employees]);

  const toggleMobileKillswitch = () => {
    setMobileKillswitchActive((prev) => !prev);
  };

  const toggleDeptMobileAccess = (departmentCode) => {
    setDepartments((prev) =>
      prev.map((d) =>
        d.department_code === departmentCode
          ? { ...d, allow_mobile_punch: !d.allow_mobile_punch }
          : d
      )
    );
  };

  const addEmployee = (newEmp) => {
    setEmployees((prev) => [newEmp, ...prev]);
  };

  const updateEmployee = (id, updated) => {
    setEmployees((prev) => prev.map((e) => (e.id === id ? { ...e, ...updated } : e)));
  };

  const deleteEmployee = (id) => {
    setEmployees((prev) => prev.filter((e) => e.id !== id));
  };

  const addDepartment = (dept) => {
    setDepartments((prev) => [...prev, dept]);
  };

  const addShift = (shift) => {
    setShifts((prev) => [...prev, shift]);
  };

  const value = {
    mobileKillswitchActive,
    toggleMobileKillswitch,
    hardwareOnline,
    geofenceRadius,
    setGeofenceRadius,
    departments,
    toggleDeptMobileAccess,
    addDepartment,
    shifts,
    addShift,
    employees,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    recentCheckins,
    setRecentCheckins,
  };

  return (
    <AttendanceSystemContext.Provider value={value}>
      {children}
    </AttendanceSystemContext.Provider>
  );
}

export function useAttendanceSystem() {
  const ctx = useContext(AttendanceSystemContext);
  if (!ctx) throw new Error('useAttendanceSystem must be used within <AttendanceSystemProvider>');
  return ctx;
}
