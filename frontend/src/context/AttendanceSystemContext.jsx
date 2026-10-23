import { createContext, useContext, useState, useEffect, useMemo } from 'react';
import {
  FACTORY_DEPARTMENTS,
  FACTORY_SHIFTS,
  normalizeDepartmentCode,
  normalizeShiftCode,
  validateShiftTimings,
  getDepartmentName,
} from '@config/factoryConfig';

const AttendanceSystemContext = createContext(null);

const STORAGE_KEY = 'factory_attendance_settings';

export const INITIAL_FACTORY_EMPLOYEES = [
  { id: 'emp-101', employee_code: 'EMP-0101', name: 'Amara Vance', email: 'amara.v@factory.internal', phone: '+1 555-0142', department_code: 'FACTORY', shift_id: 'MORN', role: 'Robotics Technician', salary_type: 'Hourly', base_salary: 28.50, status: 'ACTIVE' },
  { id: 'emp-102', employee_code: 'EMP-0102', name: 'Liam O’Connor', email: 'liam.oc@factory.internal', phone: '+1 555-0187', department_code: 'FACTORY', shift_id: 'MORN', role: 'CNC Lead Machinist', salary_type: 'Hourly', base_salary: 31.00, status: 'ACTIVE' },
  { id: 'emp-103', employee_code: 'EMP-0103', name: 'Sarah Miller', email: 'sarah.hr@factory.internal', phone: '+1 555-0129', department_code: 'HR', shift_id: 'GEN', role: 'HR Plant Manager', salary_type: 'Monthly', base_salary: 7500.00, status: 'ACTIVE' },
  { id: 'emp-104', employee_code: 'EMP-0104', name: 'Alex Johnson', email: 'alex.admin@factory.internal', phone: '+1 555-0199', department_code: 'IT', shift_id: 'GEN', role: 'Plant Security & Safety Director', salary_type: 'Monthly', base_salary: 8400.00, status: 'ACTIVE' },
  { id: 'emp-105', employee_code: 'EMP-0105', name: 'Elena Rostova', email: 'elena.r@factory.internal', phone: '+1 555-0174', department_code: 'FACTORY', shift_id: 'MORN', role: 'Senior Metrology Inspector', salary_type: 'Monthly', base_salary: 6200.00, status: 'ACTIVE' },
  { id: 'emp-106', employee_code: 'EMP-0106', name: 'Marcus Brody', email: 'marcus.b@factory.internal', phone: '+1 555-0111', department_code: 'FACTORY', shift_id: 'MORN', role: 'Assembly Shift Supervisor', salary_type: 'Monthly', base_salary: 6800.00, status: 'ACTIVE' },
  { id: 'emp-107', employee_code: 'EMP-0107', name: 'Carlos Rivera', email: 'carlos.r@factory.internal', phone: '+1 555-0138', department_code: 'FACTORY', shift_id: 'EVE', role: 'Fulfillment Supervisor', salary_type: 'Monthly', base_salary: 5800.00, status: 'ACTIVE' },
  { id: 'emp-108', employee_code: 'EMP-0108', name: 'Priya Sharma', email: 'priya.s@factory.internal', phone: '+1 555-0155', department_code: 'IT', shift_id: 'EVE', role: 'Quality Systems Specialist', salary_type: 'Hourly', base_salary: 27.00, status: 'ACTIVE' },
  { id: 'emp-109', employee_code: 'EMP-0109', name: 'Tariq Al-Mansoor', email: 'tariq.m@factory.internal', phone: '+1 555-0163', department_code: 'FACTORY', shift_id: 'EVE', role: 'Heavy Forklift Operator', salary_type: 'Hourly', base_salary: 24.50, status: 'ON_LEAVE' },
  { id: 'emp-110', employee_code: 'EMP-0110', name: 'Zara Novak', email: 'zara.n@factory.internal', phone: '+1 555-0193', department_code: 'IT', shift_id: 'GEN', role: 'High-Voltage & Automation Engineer', salary_type: 'Hourly', base_salary: 34.00, status: 'ACTIVE' },
  { id: 'emp-111', employee_code: 'EMP-0111', name: 'David Kim', email: 'david.k@factory.internal', phone: '+1 555-0182', department_code: 'FACTORY', shift_id: 'EVE', role: 'Automated Press Operator', salary_type: 'Hourly', base_salary: 26.00, status: 'TERMINATED' },
  { id: 'emp-112', employee_code: 'EMP-0112', name: 'Chloe Dubois', email: 'chloe.d@factory.internal', phone: '+1 555-0125', department_code: 'FACTORY', shift_id: 'MORN', role: 'Wiring Harness Specialist', salary_type: 'Hourly', base_salary: 25.00, status: 'ACTIVE' },
];

export const INITIAL_RECENT_CHECKINS = [
  { id: 'chk-1', employee_code: 'EMP-0101', name: 'Amara Vance', department_code: 'FACTORY', shift: 'Morning Shift', time: '05:52 AM', source: 'Hardware RFID', terminal: 'Turnstile Gate #1', status: 'ON_TIME', isOvertime: false },
  { id: 'chk-2', employee_code: 'EMP-0102', name: 'Liam O’Connor', department_code: 'FACTORY', shift: 'Morning Shift', time: '05:58 AM', source: 'Biometric Scanner', terminal: 'Bay B Entry Scanner', status: 'ON_TIME', isOvertime: false },
  { id: 'chk-3', employee_code: 'EMP-0106', name: 'Marcus Brody', department_code: 'FACTORY', shift: 'Morning Shift', time: '06:04 AM', source: 'Hardware RFID', terminal: 'Main Factory Gate', status: 'ON_TIME', isOvertime: false },
  { id: 'chk-4', employee_code: 'EMP-0112', name: 'Chloe Dubois', department_code: 'FACTORY', shift: 'Morning Shift', time: '06:18 AM', source: 'Hardware RFID', terminal: 'Turnstile Gate #2', status: 'LATE', isOvertime: false },
  { id: 'chk-5', employee_code: 'EMP-0107', name: 'Carlos Rivera', department_code: 'FACTORY', shift: 'Evening Shift', time: '01:50 PM', source: 'Mobile GPS', terminal: 'Geofence Tag (Dock 4)', status: 'ON_TIME', isOvertime: false },
  { id: 'chk-6', employee_code: 'EMP-0103', name: 'Sarah Miller', department_code: 'HR', shift: 'General Shift', time: '08:45 AM', source: 'Mobile GPS', terminal: 'Admin Entrance', status: 'ON_TIME', isOvertime: false },
  { id: 'chk-7', employee_code: 'EMP-0104', name: 'Alex Johnson', department_code: 'IT', shift: 'General Shift', time: '08:55 AM', source: 'Hardware RFID', terminal: 'Tech Hub Turnstile', status: 'ON_TIME', isOvertime: false },
  { id: 'chk-8', employee_code: 'EMP-0108', name: 'Priya Sharma', department_code: 'IT', shift: 'Evening Shift', time: '02:08 PM', source: 'Biometric Scanner', terminal: 'Server Lab Airlock', status: 'LATE', isOvertime: false },
  { id: 'chk-9', employee_code: 'EMP-0110', name: 'Zara Novak', department_code: 'IT', shift: 'General Shift', time: '06:15 PM', source: 'Hardware RFID', terminal: 'Workshop Terminal #1', status: 'OVERTIME', isOvertime: true },
];

/**
 * Normalizes an employee record to ensure it strictly belongs to one of the 3 departments
 * and one of the 3 shifts.
 */
function normalizeEmployee(emp) {
  const normDept = normalizeDepartmentCode(emp.department_code || emp.department);
  const normShift = normalizeShiftCode(emp.shift_id || emp.shift);
  return {
    ...emp,
    department_code: normDept,
    department: getDepartmentName(normDept),
    shift_id: normShift,
  };
}

export function AttendanceSystemProvider({ children }) {
  // Master Mobile Attendance Killswitch
  const [mobileKillswitchActive, setMobileKillswitchActive] = useState(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_killswitch`);
      return saved === 'true';
    } catch {
      return false;
    }
  });

  // Exactly Three Departments
  const [departments, setDepartments] = useState(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_depts`);
      if (saved) {
        const parsed = JSON.parse(saved);
        // Ensure ONLY the 3 canonical departments are present, preserving any saved mobile toggles
        return FACTORY_DEPARTMENTS.map((canonical) => {
          const match = Array.isArray(parsed)
            ? parsed.find(
                (d) =>
                  normalizeDepartmentCode(d.department_code || d.name) === canonical.department_code
              )
            : null;
          return match
            ? { ...canonical, allow_mobile_punch: match.allow_mobile_punch ?? canonical.allow_mobile_punch }
            : canonical;
        });
      }
    } catch {
      // Fall through to default
    }
    return FACTORY_DEPARTMENTS;
  });

  // Exactly Three Shifts
  const [shifts, setShifts] = useState(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_shifts`);
      if (saved) {
        const parsed = JSON.parse(saved);
        // Ensure ONLY the 3 canonical shifts exist, preserving any configured custom timings
        return FACTORY_SHIFTS.map((canonical) => {
          const match = Array.isArray(parsed)
            ? parsed.find(
                (s) =>
                  normalizeShiftCode(s.shift_code || s.name || s.id) === canonical.shift_code
              )
            : null;
          if (match) {
            return {
              ...canonical,
              startTime: match.startTime || canonical.startTime,
              endTime: match.endTime || canonical.endTime,
              breakDurationMins: Number(match.breakDurationMins) || canonical.breakDurationMins,
              overtimeBufferMins: Number(match.overtimeBufferMins) || canonical.overtimeBufferMins,
              maxOtHours: Number(match.maxOtHours) || canonical.maxOtHours,
            };
          }
          return canonical;
        });
      }
    } catch {
      // Fall through to default
    }
    return FACTORY_SHIFTS;
  });

  // Employees - carefully normalized to the 3 departments & 3 shifts
  const [employees, setEmployees] = useState(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_emps`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map(normalizeEmployee);
        }
      }
    } catch {
      // Fall through to default
    }
    return INITIAL_FACTORY_EMPLOYEES.map(normalizeEmployee);
  });

  const [recentCheckins, setRecentCheckins] = useState(INITIAL_RECENT_CHECKINS);
  const [hardwareOnline] = useState(true);
  const [geofenceRadius, setGeofenceRadius] = useState(150);

  // Sync department employee counts
  const departmentsWithCounts = useMemo(() => {
    return departments.map((d) => {
      const count = employees.filter((e) => e.department_code === d.department_code).length;
      return { ...d, employeeCount: count };
    });
  }, [departments, employees]);

  // Sync shift active worker counts
  const shiftsWithCounts = useMemo(() => {
    return shifts.map((s) => {
      const count = employees.filter(
        (e) => e.shift_id === s.shift_code && e.status !== 'TERMINATED'
      ).length;
      return { ...s, activeWorkers: count };
    });
  }, [shifts, employees]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_killswitch`, String(mobileKillswitchActive));
  }, [mobileKillswitchActive]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_depts`, JSON.stringify(departmentsWithCounts));
  }, [departmentsWithCounts]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_shifts`, JSON.stringify(shiftsWithCounts));
  }, [shiftsWithCounts]);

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

  /**
   * Update shift timings for one of the three shifts
   */
  const updateShiftTiming = (shiftCodeOrId, timingUpdates) => {
    const code = normalizeShiftCode(shiftCodeOrId);
    const { startTime, endTime, breakDurationMins, overtimeBufferMins, maxOtHours } = timingUpdates;

    const validation = validateShiftTimings(startTime, endTime);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    setShifts((prev) =>
      prev.map((s) => {
        if (s.shift_code === code || s.id === shiftCodeOrId) {
          return {
            ...s,
            startTime,
            endTime,
            ...(breakDurationMins !== undefined ? { breakDurationMins: Number(breakDurationMins) } : {}),
            ...(overtimeBufferMins !== undefined ? { overtimeBufferMins: Number(overtimeBufferMins) } : {}),
            ...(maxOtHours !== undefined ? { maxOtHours: Number(maxOtHours) } : {}),
          };
        }
        return s;
      })
    );
  };

  /**
   * Assign a list of employee IDs to a target shift (MORN, EVE, GEN)
   */
  const assignEmployeesToShift = (targetShiftCodeOrId, employeeIds) => {
    const targetShiftCode = normalizeShiftCode(targetShiftCodeOrId);
    const idSet = new Set(employeeIds);

    setEmployees((prev) =>
      prev.map((emp) => {
        if (idSet.has(emp.id)) {
          return { ...emp, shift_id: targetShiftCode };
        }
        return emp;
      })
    );
  };

  /**
   * Reassign a single employee to a shift
   */
  const reassignEmployeeShift = (employeeId, targetShiftCodeOrId) => {
    const targetShiftCode = normalizeShiftCode(targetShiftCodeOrId);
    setEmployees((prev) =>
      prev.map((emp) =>
        emp.id === employeeId ? { ...emp, shift_id: targetShiftCode } : emp
      )
    );
  };

  const addEmployee = (newEmp) => {
    const normalized = normalizeEmployee(newEmp);
    setEmployees((prev) => [normalized, ...prev]);
  };

  const updateEmployee = (id, updated) => {
    setEmployees((prev) =>
      prev.map((e) => (e.id === id ? normalizeEmployee({ ...e, ...updated }) : e))
    );
  };

  const deleteEmployee = (id) => {
    setEmployees((prev) => prev.filter((e) => e.id !== id));
  };

  // Prevent creating unauthorized additional departments or shifts
  const addDepartment = () => {
    throw new Error('Creation of additional departments is restricted. Factory operates strictly with HR, IT, and Factory departments.');
  };

  const addShift = () => {
    throw new Error('Creation of additional shift types is restricted. Factory operates strictly with Morning, Evening, and General shifts.');
  };

  const value = {
    mobileKillswitchActive,
    toggleMobileKillswitch,
    hardwareOnline,
    geofenceRadius,
    setGeofenceRadius,
    departments: departmentsWithCounts,
    toggleDeptMobileAccess,
    addDepartment,
    shifts: shiftsWithCounts,
    addShift,
    updateShiftTiming,
    assignEmployeesToShift,
    reassignEmployeeShift,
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
