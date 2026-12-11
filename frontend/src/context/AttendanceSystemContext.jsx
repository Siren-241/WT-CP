import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import {
  normalizeDepartmentCode,
  validateShiftTimings,
  getDepartmentName,
  generateDepartmentCode,
  getDepartmentPrefix,
} from '@config/factoryConfig';
import departmentService from '@api/departmentService';
import shiftService from '@api/shiftService';
import employeeService from '@api/employeeService';
import settingsService from '@api/settingsService';
import attendanceService from '@api/attendanceService';
import { useAuth } from '@auth/useAuth';
import { getStoredToken } from '@auth/tokenUtils';

const AttendanceSystemContext = createContext(null);

const STORAGE_KEY = 'factory_attendance_settings';

/**
 * Normalizes an employee record to ensure it belongs to a known department and shift code.
 */
function normalizeEmployee(emp) {
  const rawDeptCode = String(emp.department_code || emp.departmentCode || '').trim().toUpperCase();
  const normDept = normalizeDepartmentCode(rawDeptCode || emp.department);
  const resolvedDeptCode = rawDeptCode || (normDept === 'DEFAULT' ? 'DEFAULT' : `${getDepartmentPrefix(normDept)}001`);
  const rawShift = emp.shift_id ?? emp.shiftId ?? emp.shift ?? null;
  return {
    ...emp,
    id: emp.id || emp.employee_code || emp.employeeCode,
    employee_code: emp.employee_code || emp.employeeCode || emp.id,
    department_code: resolvedDeptCode,
    departmentCode: resolvedDeptCode,
    department: emp.department || emp.departmentName || getDepartmentName(resolvedDeptCode),
    shift_id: rawShift,
    shiftId: rawShift,
    base_salary: Number(emp.base_salary ?? emp.baseSalary ?? 0),
    salary_type: emp.salary_type || emp.salaryType || 'Hourly',
    status: emp.status || (emp.isActive ? 'ACTIVE' : 'INACTIVE'),
  };
}

export function AttendanceSystemProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [isBackendLoaded, setIsBackendLoaded] = useState(false);

  // Clear any legacy mock employees from previous sessions in localStorage
  useEffect(() => {
    try {
      localStorage.removeItem(`${STORAGE_KEY}_emps`);
      localStorage.removeItem(`${STORAGE_KEY}_recentCheckins`);
    } catch {
      // ignore
    }
  }, []);

  // Master Mobile Attendance Killswitch
  const [mobileKillswitchActive, setMobileKillswitchActive] = useState(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_killswitch`);
      return saved === 'true';
    } catch {
      return false;
    }
  });

  // Dynamic Departments State (Loaded live from database)
  const [departments, setDepartments] = useState([]);

  // Initial shifts plus any shifts created in the frontend (Loaded live from database)
  const [shifts, setShifts] = useState([]);

  // Employees - ONLY live records from the database
  const [employees, setEmployees] = useState([]);

  // Checkins - ONLY live records from the database
  const [recentCheckins, setRecentCheckins] = useState([]);
  const [liveAttendanceStatus, setLiveAttendanceStatus] = useState({
    totalActiveEmployees: 0,
    departments: [],
  });
  const [hardwareOnline] = useState(true);
  const [geofenceRadius, setGeofenceRadius] = useState(150);
  const [geofenceCoords, setGeofenceCoords] = useState({ latitude: null, longitude: null });

  // ── Sync from Backend on authentication / mount ─────────────
  const syncWithBackend = useCallback(async () => {
    try {
      const [deptRes, shiftRes, empRes, settingsRes, attRes, liveRes] = await Promise.allSettled([
        departmentService.getDepartments(),
        shiftService.getShifts(),
        employeeService.getEmployees({ limit: 100 }),
        settingsService.getSettings(),
        attendanceService.getRecentAttendance(),
        attendanceService.getLiveStatus(),
      ]);

      if (deptRes.status === 'fulfilled' && Array.isArray(deptRes.value) && deptRes.value.length > 0) {
        setDepartments(deptRes.value.map((d) => ({
          id: d.departmentCode || d.department_code,
          department_code: d.departmentCode || d.department_code,
          departmentCode: d.departmentCode || d.department_code,
          name: d.name,
          isDefault: Boolean(d.isDefault || String(d.departmentCode || d.department_code || '').toUpperCase() === 'DEFAULT'),
          allow_mobile_punch: d.isMobileEnabled ?? d.allow_mobile_punch ?? true,
          isMobileEnabled: d.isMobileEnabled ?? d.allow_mobile_punch ?? true,
          description: d.description || `${d.name} Department`,
          manager: d.manager || '—',
        })));
      }

      if (shiftRes.status === 'fulfilled' && Array.isArray(shiftRes.value) && shiftRes.value.length > 0) {
        setShifts(shiftRes.value.map((s) => ({
          id: s.id,
          shift_code: s.shift_code || s.shiftName || s.id,
          title: s.shiftName || s.title || s.name,
          name: s.shiftName || s.name || s.title,
          startTime: s.startTime?.slice(0, 5) || '06:00',
          endTime: s.endTime?.slice(0, 5) || '14:00',
          breakDurationMins: s.breakDurationMinutes ?? s.breakDurationMins ?? 60,
          overtimeBufferMins: s.otLimitBufferMinutes ?? s.overtimeBufferMins ?? 30,
          maxOtHours: s.maxOtHours ?? 2,
          description: s.description || 'Standard shift schedule.',
          color: s.color || 'blue',
          status: 'ACTIVE',
        })));
      }

      if (empRes.status === 'fulfilled') {
        const empList = empRes.value?.data || (Array.isArray(empRes.value) ? empRes.value : []);
        if (empList.length > 0) {
          setEmployees(empList.map((e) => ({
            id: e.employeeCode || e.employee_code || e.id,
            employee_code: e.employeeCode || e.employee_code || e.id,
            employeeCode: e.employeeCode || e.employee_code || e.id,
            name: e.name || [e.firstName, e.lastName].filter(Boolean).join(' ') || e.employee_code,
            firstName: e.firstName || e.name?.split(' ')[0] || '',
            lastName: e.lastName || e.name?.split(' ').slice(1).join(' ') || '',
            email: e.email || '',
            phone: e.phone || '',
            role: e.role || 'EMPLOYEE',
            department_code: e.departmentCode || e.department_code || 'FA001',
            departmentCode: e.departmentCode || e.department_code || 'FA001',
            department: e.departmentName || getDepartmentName(e.department_code),
            shift_id: e.shiftId ?? e.shift_id ?? null,
            shiftId: e.shiftId ?? e.shift_id ?? null,
            base_salary: Number(e.baseSalary ?? e.base_salary ?? 0),
            salary_type: e.salaryType || e.salary_type || 'Hourly',
            status: e.status || (e.isActive ? 'ACTIVE' : 'INACTIVE'),
            isActive: e.isActive ?? (e.status === 'ACTIVE'),
            hasBiometricData: e.hasBiometricData ?? false,
          })));
        }
      }

      if (settingsRes.status === 'fulfilled' && settingsRes.value) {
        const s = settingsRes.value;
        if (s.mobileAttendanceEnabled !== undefined) {
          setMobileKillswitchActive(!s.mobileAttendanceEnabled);
        }
        if (s.geofenceRadiusMeters !== undefined && s.geofenceRadiusMeters !== null) {
          setGeofenceRadius(Number(s.geofenceRadiusMeters) || 150);
        }
        setGeofenceCoords({
          latitude: s.geofenceLatitude !== null && s.geofenceLatitude !== undefined ? Number(s.geofenceLatitude) : null,
          longitude: s.geofenceLongitude !== null && s.geofenceLongitude !== undefined ? Number(s.geofenceLongitude) : null,
        });
      }

      if (attRes.status === 'fulfilled' && Array.isArray(attRes.value)) {
        setRecentCheckins(attRes.value);
      }

      if (liveRes.status === 'fulfilled' && liveRes.value) {
        setLiveAttendanceStatus(liveRes.value);
      }

      setIsBackendLoaded(true);
    } catch (err) {
      console.warn('Backend sync warning:', err);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated || getStoredToken()) {
      syncWithBackend();
    }
  }, [isAuthenticated, syncWithBackend]);

  // Sync department employee counts
  const departmentsWithCounts = useMemo(() => {
    return departments.map((d) => {
      const targetCode = String(d.department_code || d.departmentCode || '').toUpperCase();
      const count = employees.filter(
        (e) => String(e.department_code || e.departmentCode || '').toUpperCase() === targetCode
      ).length;
      return { ...d, employeeCount: count };
    });
  }, [departments, employees]);

  // Sync shift active worker counts
  const shiftsWithCounts = useMemo(() => {
    return shifts.map((s) => {
      const count = employees.filter((e) => {
        if (e.status === 'TERMINATED') return false;
        const empShift = e.shift_id || e.shiftId;
        return empShift === s.id || (s.shift_code && empShift === s.shift_code);
      }).length;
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

  const toggleMobileKillswitch = async () => {
    const nextVal = !mobileKillswitchActive;
    setMobileKillswitchActive(nextVal);
    try {
      await settingsService.updateSettings({
        mobileAttendanceEnabled: !nextVal,
      });
    } catch (err) {
      console.warn('Failed to persist mobile killswitch to backend:', err);
    }
  };

  const updateGeofenceSettings = async ({
    geofenceLatitude,
    geofenceLongitude,
    geofenceRadiusMeters,
  }) => {
    const saved = await settingsService.updateSettings({
      geofenceLatitude,
      geofenceLongitude,
      geofenceRadiusMeters,
    });
    if (saved?.geofenceRadiusMeters !== undefined && saved?.geofenceRadiusMeters !== null) {
      setGeofenceRadius(Number(saved.geofenceRadiusMeters));
    } else if (geofenceRadiusMeters !== undefined) {
      setGeofenceRadius(Number(geofenceRadiusMeters));
    }
    setGeofenceCoords({
      latitude:
        saved?.geofenceLatitude !== undefined
          ? saved.geofenceLatitude
          : geofenceLatitude,
      longitude:
        saved?.geofenceLongitude !== undefined
          ? saved.geofenceLongitude
          : geofenceLongitude,
    });
    return saved;
  };

  const toggleDeptMobileAccess = async (departmentCode) => {
    const current = departments.find((d) => d.department_code === departmentCode);
    const newAllowed = !current?.allow_mobile_punch;

    setDepartments((prev) =>
      prev.map((d) =>
        d.department_code === departmentCode
          ? { ...d, allow_mobile_punch: newAllowed, isMobileEnabled: newAllowed }
          : d
      )
    );

    try {
      await departmentService.updateDepartment(departmentCode, {
        isMobileEnabled: newAllowed,
      });
    } catch (err) {
      console.warn('Failed to update department mobile access on backend:', err);
    }
  };

  /**
   * Update timings for a shift.
   */
  const updateShiftTiming = async (shiftCodeOrId, timingUpdates) => {
    const { startTime, endTime, breakDurationMins, overtimeBufferMins, maxOtHours } = timingUpdates;

    const validation = validateShiftTimings(startTime, endTime);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const target = shifts.find((s) => s.id === shiftCodeOrId || s.shift_code === shiftCodeOrId || s.name === shiftCodeOrId);
    const targetId = target?.id || shiftCodeOrId;

    setShifts((prev) =>
      prev.map((s) => {
        if (s.id === targetId || s.shift_code === shiftCodeOrId || s.name === shiftCodeOrId) {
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

    try {
      if (targetId) {
        const cleanTime = (t) => {
          if (!t) return '08:00:00';
          const parts = String(t).trim().split(':');
          const h = (parts[0] || '00').padStart(2, '0');
          const m = (parts[1] || '00').padStart(2, '0');
          const s = (parts[2] || '00').slice(0, 2).padStart(2, '0');
          return `${h}:${m}:${s}`;
        };

        await shiftService.updateShift(targetId, {
          startTime: cleanTime(startTime),
          endTime: cleanTime(endTime),
          breakDurationMinutes: Number(breakDurationMins || 60),
          otLimitBufferMinutes: Number(overtimeBufferMins || 30),
        });

        // Refetch shifts
        const freshShifts = await shiftService.getShifts();
        if (Array.isArray(freshShifts) && freshShifts.length > 0) {
          setShifts(
            freshShifts.map((s) => ({
              id: s.id,
              shift_code: s.shift_code || s.shiftName || s.id,
              title: s.shiftName || s.title || s.name,
              name: s.shiftName || s.name || s.title,
              startTime: s.startTime?.slice(0, 5) || '06:00',
              endTime: s.endTime?.slice(0, 5) || '14:00',
              breakDurationMins: s.breakDurationMinutes ?? s.breakDurationMins ?? 60,
              overtimeBufferMins: s.otLimitBufferMinutes ?? s.overtimeBufferMins ?? 30,
              maxOtHours: s.maxOtHours ?? 2,
              description: s.description || 'Standard shift schedule.',
              color: s.color || 'blue',
              status: 'ACTIVE',
            }))
          );
        }
      }
    } catch (err) {
      console.error('Failed to update shift timing on backend:', err);
      throw err;
    }
  };

  /**
   * Assign a list of employee IDs to a target shift (UUID or shift code/name)
   */
  const assignEmployeesToShift = async (targetShiftCodeOrId, employeeIds) => {
    const targetShift = shifts.find(
      (s) => s.id === targetShiftCodeOrId || s.shift_code === targetShiftCodeOrId || s.name === targetShiftCodeOrId
    );
    const shiftUuid = targetShift?.id || targetShiftCodeOrId;
    const idSet = new Set(employeeIds);

    // Optimistically update employees state
    setEmployees((prev) =>
      prev.map((emp) => {
        const empCode = emp.employee_code || emp.id;
        if (idSet.has(empCode) || idSet.has(emp.id)) {
          return { ...emp, shift_id: shiftUuid, shiftId: shiftUuid };
        }
        if (emp.shift_id === shiftUuid || emp.shiftId === shiftUuid) {
          return { ...emp, shift_id: null, shiftId: null };
        }
        return emp;
      })
    );

    try {
      if (shiftUuid) {
        await shiftService.assignShift(shiftUuid, employeeIds);
      }
      // Re-sync with backend to ensure perfect consistency
      const freshEmps = await employeeService.getEmployees({ limit: 100 });
      if (freshEmps?.data && Array.isArray(freshEmps.data)) {
        setEmployees(freshEmps.data.map(normalizeEmployee));
      }
    } catch (err) {
      console.error('Failed to assign employees to shift on backend:', err);
      throw err;
    }
  };

  /**
   * Reassign a single employee to a shift
   */
  const reassignEmployeeShift = async (employeeId, targetShiftCodeOrId) => {
    await assignEmployeesToShift(targetShiftCodeOrId, [employeeId]);
  };

  const addEmployee = async (newEmp) => {
    const normalized = normalizeEmployee(newEmp);
    setEmployees((prev) => [normalized, ...prev]);

    try {
      // Find matching shift in DB
      let targetShiftId = newEmp.shiftId || newEmp.shift_id;
      const matchedShift = shifts.find(
        (s) => s.id === targetShiftId || s.shift_code === targetShiftId || s.name === targetShiftId
      );
      if (matchedShift?.id && matchedShift.id.length > 10) {
        targetShiftId = matchedShift.id;
      } else if (shifts.length > 0) {
        targetShiftId = shifts[0].id;
      }

      // Find matching department in DB
      let targetDeptCode = newEmp.departmentCode || newEmp.department_code;
      const matchedDept = departments.find(
        (d) => d.department_code === targetDeptCode || d.name === targetDeptCode
      );
      if (matchedDept?.department_code) {
        targetDeptCode = matchedDept.department_code;
      } else if (departments.length > 0) {
        targetDeptCode = departments[0].department_code;
      }

      const [firstName, ...rest] = (newEmp.name || '').split(' ');
      const payload = {
        employeeCode: newEmp.employee_code || newEmp.employeeCode,
        firstName: newEmp.firstName || firstName || 'Staff',
        lastName: newEmp.lastName || rest.join(' ') || 'Member',
        email: newEmp.email || `${(newEmp.employee_code || 'emp').toLowerCase()}@factory.internal`,
        phone: newEmp.phone || '+1 555-0100',
        role: newEmp.role || 'EMPLOYEE',
        departmentCode: targetDeptCode,
        shiftId: targetShiftId,
        baseSalary: Number(newEmp.base_salary ?? newEmp.baseSalary ?? 25),
        salaryType: (newEmp.salary_type || newEmp.salaryType || 'Hourly').toUpperCase(),
        password: newEmp.password || 'SecurePassword123!',
      };

      await employeeService.createEmployee(payload);

      // Re-fetch from backend to lock in real database row
      const fresh = await employeeService.getEmployees({ limit: 100 });
      if (fresh?.data && Array.isArray(fresh.data)) {
        setEmployees(fresh.data.map(normalizeEmployee));
      }
    } catch (err) {
      console.error('Backend addEmployee note:', err);
      throw err;
    }
  };

  const updateEmployee = async (id, updated) => {
    const previousEmployees = employees;
    setEmployees((prev) =>
      prev.map((e) =>
        e.id === id || e.employee_code === id ? normalizeEmployee({ ...e, ...updated }) : e
      )
    );

    try {
      await employeeService.updateEmployee(id, {
        firstName: updated.firstName,
        lastName: updated.lastName,
        email: updated.email,
        phone: updated.phone,
        ...(updated.role !== undefined ? { role: updated.role } : {}),
        departmentCode: updated.department_code || updated.departmentCode,
        shiftId: updated.shift_id || updated.shiftId,
        baseSalary: updated.base_salary,
        salaryType: updated.salary_type ? String(updated.salary_type).toUpperCase() : undefined,
        isActive: updated.status ? updated.status === 'ACTIVE' : updated.isActive,
      });
    } catch (err) {
      setEmployees(previousEmployees);
      console.warn('Backend updateEmployee note:', err);
      throw err;
    }
  };

  const deleteEmployee = async (id) => {
    setEmployees((prev) => prev.filter((e) => e.id !== id && e.employee_code !== id));

    try {
      await employeeService.deleteEmployee(id);
    } catch (err) {
      console.warn('Backend deleteEmployee note:', err);
    }
  };

  const addDepartment = async (deptData) => {
    const cleanName = (deptData.name || '').trim();
    const newDept = {
      id: deptData.id || deptData.department_code || `dept-${Date.now()}`,
      department_code: deptData.department_code || generateDepartmentCode(cleanName, departments),
      departmentCode: deptData.department_code || generateDepartmentCode(cleanName, departments),
      name: deptData.name,
      description: deptData.description || '',
      allow_mobile_punch: deptData.allow_mobile_punch ?? false,
      isMobileEnabled: deptData.allow_mobile_punch ?? false,
      manager: deptData.manager || '—',
      employeeCount: 0,
      ...deptData,
    };
    setDepartments((prev) => [...prev, newDept]);

    try {
      await departmentService.createDepartment({
        departmentCode: newDept.department_code,
        name: newDept.name,
        isMobileEnabled: newDept.allow_mobile_punch,
      });
    } catch (err) {
      console.warn('Backend createDepartment note:', err);
    }

    return newDept;
  };

  const updateDepartment = async (deptCodeOrId, updates) => {
    setDepartments((prev) =>
      prev.map((d) =>
        d.id === deptCodeOrId || d.department_code === deptCodeOrId
          ? { ...d, ...updates }
          : d
      )
    );

    try {
      await departmentService.updateDepartment(deptCodeOrId, {
        name: updates.name,
        isMobileEnabled: updates.allow_mobile_punch ?? updates.isMobileEnabled,
      });
    } catch (err) {
      console.warn('Backend updateDepartment note:', err);
    }
  };

  const deleteDepartment = async (deptCodeOrId) => {
    if (String(deptCodeOrId || '').toUpperCase() === 'DEFAULT') {
      throw new Error('Default department cannot be deleted');
    }

    const res = await departmentService.deleteDepartment(deptCodeOrId);
    await syncWithBackend();
    return res;
  };

  const addShift = async (shiftData) => {
    try {
      const cleanTime = (t) => {
        if (!t) return '08:00:00';
        const parts = String(t).trim().split(':');
        const h = (parts[0] || '00').padStart(2, '0');
        const m = (parts[1] || '00').padStart(2, '0');
        const s = (parts[2] || '00').slice(0, 2).padStart(2, '0');
        return `${h}:${m}:${s}`;
      };

      const start = cleanTime(shiftData.startTime);
      const end = cleanTime(shiftData.endTime);

      const [sh, sm] = start.split(':').map(Number);
      const [eh, em] = end.split(':').map(Number);
      let diff = (eh * 60 + em) - (sh * 60 + sm);
      if (diff <= 0) diff += 24 * 60;

      await shiftService.createShift({
        shiftName: shiftData.name.trim(),
        startTime: start,
        endTime: end,
        scheduledDurationMinutes: diff,
        breakDurationMinutes: Number(shiftData.breakDurationMins || 60),
        otLimitBufferMinutes: Number(shiftData.overtimeBufferMins || 30),
      });

      // Refetch shifts list from backend to ensure real database persistence
      const freshShifts = await shiftService.getShifts();
      if (Array.isArray(freshShifts) && freshShifts.length > 0) {
        setShifts(
          freshShifts.map((s) => ({
            id: s.id,
            shift_code: s.shift_code || s.shiftName || s.id,
            title: s.shiftName || s.title || s.name,
            name: s.shiftName || s.name || s.title,
            startTime: s.startTime?.slice(0, 5) || '06:00',
            endTime: s.endTime?.slice(0, 5) || '14:00',
            breakDurationMins: s.breakDurationMinutes ?? s.breakDurationMins ?? 60,
            overtimeBufferMins: s.otLimitBufferMinutes ?? s.overtimeBufferMins ?? 30,
            maxOtHours: s.maxOtHours ?? 2,
            description: s.description || 'Standard shift schedule.',
            color: s.color || 'blue',
            status: 'ACTIVE',
          }))
        );
      }
    } catch (err) {
      console.error('Failed to create shift on backend:', err);
      throw err;
    }
  };

  const deleteShift = async (shiftIdOrCode) => {
    try {
      const target = shifts.find(
        (s) => s.id === shiftIdOrCode || s.shift_code === shiftIdOrCode || s.name === shiftIdOrCode
      );
      const targetId = target?.id || shiftIdOrCode;

      if (targetId) {
        await shiftService.deleteShift(targetId);
      }

      // Optimistically remove from state & unassign employees
      setShifts((prev) => prev.filter((s) => s.id !== targetId && s.id !== shiftIdOrCode));
      setEmployees((prev) =>
        prev.map((e) =>
          e.shift_id === targetId || e.shiftId === targetId
            ? { ...e, shift_id: null, shiftId: null }
            : e
        )
      );

      // Re-sync with backend
      const [freshShifts, freshEmps] = await Promise.all([
        shiftService.getShifts(),
        employeeService.getEmployees({ limit: 100 }),
      ]);
      if (Array.isArray(freshShifts)) {
        setShifts(
          freshShifts.map((s) => ({
            id: s.id,
            shift_code: s.shift_code || s.shiftName || s.id,
            title: s.shiftName || s.title || s.name,
            name: s.shiftName || s.name || s.title,
            startTime: s.startTime?.slice(0, 5) || '06:00',
            endTime: s.endTime?.slice(0, 5) || '14:00',
            breakDurationMins: s.breakDurationMinutes ?? s.breakDurationMins ?? 60,
            overtimeBufferMins: s.otLimitBufferMinutes ?? s.overtimeBufferMins ?? 30,
            maxOtHours: s.maxOtHours ?? 2,
            description: s.description || 'Standard shift schedule.',
            color: s.color || 'blue',
            status: 'ACTIVE',
          }))
        );
      }
      if (freshEmps?.data && Array.isArray(freshEmps.data)) {
        setEmployees(freshEmps.data.map(normalizeEmployee));
      }
    } catch (err) {
      console.error('Failed to delete shift on backend:', err);
      throw err;
    }
  };

  const refreshAttendance = useCallback(async () => {
    const [freshRecent, freshLiveStatus] = await Promise.all([
      attendanceService.getRecentAttendance(),
      attendanceService.getLiveStatus(),
    ]);

    if (Array.isArray(freshRecent)) {
      setRecentCheckins(freshRecent);
    }
    setLiveAttendanceStatus(freshLiveStatus);
  }, []);

  const recordManualAttendance = async (attendanceData) => {
    try {
      const res = await attendanceService.recordManual(attendanceData);
      await refreshAttendance();
      return res;
    } catch (err) {
      console.error('Manual attendance record failed:', err);
      throw err;
    }
  };

  const updateAttendanceRecord = async (sessionId, updateData) => {
    try {
      const res = await attendanceService.updateSession(sessionId, updateData);
      await refreshAttendance();
      return res;
    } catch (err) {
      console.error('Update attendance failed:', err);
      throw err;
    }
  };

  const value = {
    mobileKillswitchActive,
    toggleMobileKillswitch,
    hardwareOnline,
    geofenceRadius,
    setGeofenceRadius,
    geofenceCoords,
    updateGeofenceSettings,
    departments: departmentsWithCounts,
    toggleDeptMobileAccess,
    addDepartment,
    updateDepartment,
    deleteDepartment,
    shifts: shiftsWithCounts,
    addShift,
    updateShiftTiming,
    deleteShift,
    assignEmployeesToShift,
    reassignEmployeeShift,
    employees,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    recentCheckins,
    liveAttendanceStatus,
    setRecentCheckins,
    recordManualAttendance,
    updateAttendanceRecord,
    refreshAttendance,
    syncWithBackend,
    isBackendLoaded,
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
