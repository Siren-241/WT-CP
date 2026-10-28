import { useState, useMemo } from 'react';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import Card from '@components/common/Card';
import Modal from '@components/feedback/Modal';
import Badge from '@components/common/Badge';
import Avatar from '@components/common/Avatar';
import {
  FACTORY_SHIFTS,
  normalizeShiftCode,
  normalizeDepartmentCode,
  getDepartmentName,
  validateShiftTimings,
} from '@config/factoryConfig';
import {
  Clock,
  Building2,
  Edit2,
  UserPlus,
  Search,
  Filter,
  AlertCircle,
  ArrowRightLeft,
  CheckSquare,
  Square,
} from 'lucide-react';
import './ShiftListPage.css';

export default function ShiftListPage() {
  const { notify } = useNotification();
  const {
    shifts,
    employees,
    addShift,
    updateShiftTiming,
    assignEmployeesToShift,
    reassignEmployeeShift,
  } = useAttendanceSystem();

  // Search & Filters for Roster Table
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [shiftFilter, setShiftFilter] = useState('');

  // ── Modal 1: Add Shift ──
  const [isAddShiftModalOpen, setIsAddShiftModalOpen] = useState(false);
  const [addShiftForm, setAddShiftForm] = useState({
    name: '',
    shift_code: '',
    startTime: '',
    endTime: '',
    breakDurationMins: '',
    overtimeBufferMins: '',
  });
  const [addShiftErrors, setAddShiftErrors] = useState({});
  const [isSavingAddShift, setIsSavingAddShift] = useState(false);

  // ── Modal 1: Edit Shift Timings ──
  const [isTimingModalOpen, setIsTimingModalOpen] = useState(false);
  const [timingForm, setTimingForm] = useState({
    shift_code: 'MORN',
    name: 'Morning Shift',
    startTime: '06:00',
    endTime: '14:00',
    breakDurationMins: 30,
    overtimeBufferMins: 15,
    maxOtHours: 4,
  });
  const [timingErrors, setTimingErrors] = useState({});
  const [isSavingTiming, setIsSavingTiming] = useState(false);

  // ── Modal 2: Bulk Assign Employees ──
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [assignTargetShift, setAssignTargetShift] = useState('MORN');
  const [assignDeptFilter, setAssignDeptFilter] = useState('');
  const [assignSearch, setAssignSearch] = useState('');
  const [selectedEmployees, setSelectedEmployees] = useState(new Set());
  const [isSavingAssign, setIsSavingAssign] = useState(false);

  const resetAddShiftForm = () => {
    setAddShiftForm({
      name: '',
      shift_code: '',
      startTime: '',
      endTime: '',
      breakDurationMins: '',
      overtimeBufferMins: '',
    });
    setAddShiftErrors({});
  };

  const validateShiftForm = (form, checkCode = false) => {
    const errors = {};
    if (!form.name.trim()) errors.name = 'Shift name is required';
    if (!form.shift_code.trim()) errors.shift_code = 'Shift code is required';
    if (checkCode && shifts.some((shift) => shift.shift_code.toLowerCase() === form.shift_code.trim().toLowerCase())) {
      errors.shift_code = 'A shift with this code already exists';
    }
    const timingValidation = validateShiftTimings(form.startTime, form.endTime);
    if (!timingValidation.valid) errors.general = timingValidation.error;
    if (form.breakDurationMins === '' || !Number.isFinite(Number(form.breakDurationMins)) || Number(form.breakDurationMins) < 0) {
      errors.breakDurationMins = 'Break duration is required';
    }
    if (form.overtimeBufferMins === '' || !Number.isFinite(Number(form.overtimeBufferMins)) || Number(form.overtimeBufferMins) < 0) {
      errors.overtimeBufferMins = 'Overtime grace buffer is required';
    }
    return errors;
  };

  const handleAddShift = (e) => {
    e.preventDefault();
    const errors = validateShiftForm(addShiftForm, true);
    if (Object.keys(errors).length > 0) {
      setAddShiftErrors(errors);
      return;
    }

    setIsSavingAddShift(true);
    try {
      addShift({
        ...addShiftForm,
        shift_code: addShiftForm.shift_code.trim().toUpperCase(),
      });
      notify.success(`${addShiftForm.name.trim()} was added to the shift list.`);
      setIsAddShiftModalOpen(false);
      resetAddShiftForm();
    } catch (err) {
      setAddShiftErrors({ general: err.message || 'Failed to add shift' });
      notify.error(err.message || 'Failed to add shift');
    } finally {
      setIsSavingAddShift(false);
    }
  };

  // Quick Open Timing Modal for a specific shift
  const openTimingModal = (shiftObj) => {
    setTimingForm({
      shift_code: shiftObj.shift_code,
      name: shiftObj.name,
      startTime: shiftObj.startTime,
      endTime: shiftObj.endTime,
      breakDurationMins: shiftObj.breakDurationMins || 30,
      overtimeBufferMins: shiftObj.overtimeBufferMins || 15,
      maxOtHours: shiftObj.maxOtHours || 4,
    });
    setTimingErrors({});
    setIsTimingModalOpen(true);
  };

  // Quick Open Assign Modal for a specific shift
  const openAssignModal = (shiftCode = 'MORN') => {
    const code = normalizeShiftCode(shiftCode);
    setAssignTargetShift(code);
    setAssignDeptFilter('');
    setAssignSearch('');
    // Pre-populate with currently assigned employees
    const currentlyAssigned = new Set(
      employees
        .filter((e) => normalizeShiftCode(e.shift_id) === code && e.status !== 'TERMINATED')
        .map((e) => e.id)
    );
    setSelectedEmployees(currentlyAssigned);
    setIsAssignModalOpen(true);
  };

  // Handle Save Shift Timings
  const handleSaveTimings = async (e) => {
    e.preventDefault();
    const validation = validateShiftTimings(timingForm.startTime, timingForm.endTime);
    const errors = {};
    if (!validation.valid) errors.general = validation.error;
    if (timingForm.breakDurationMins === '' || !Number.isFinite(Number(timingForm.breakDurationMins)) || Number(timingForm.breakDurationMins) < 0) {
      errors.breakDurationMins = 'Break duration is required';
    }
    if (timingForm.overtimeBufferMins === '' || !Number.isFinite(Number(timingForm.overtimeBufferMins)) || Number(timingForm.overtimeBufferMins) < 0) {
      errors.overtimeBufferMins = 'Overtime grace buffer is required';
    }
    if (Object.keys(errors).length > 0) {
      setTimingErrors(errors);
      return;
    }

    setIsSavingTiming(true);
    try {
      updateShiftTiming(timingForm.shift_code, {
        startTime: timingForm.startTime,
        endTime: timingForm.endTime,
        breakDurationMins: timingForm.breakDurationMins,
        overtimeBufferMins: timingForm.overtimeBufferMins,
        maxOtHours: timingForm.maxOtHours,
      });

      notify.success(
        `${timingForm.name} timings updated to ${timingForm.startTime} – ${timingForm.endTime}`
      );
      setIsTimingModalOpen(false);
      setTimingErrors({});
    } catch (err) {
      setTimingErrors({ general: err.message || 'Failed to update shift timings' });
      notify.error(err.message || 'Failed to update shift timings');
    } finally {
      setIsSavingTiming(false);
    }
  };

  // Handle Save Bulk Shift Assignments
  const handleSaveAssignments = async (e) => {
    e.preventDefault();
    setIsSavingAssign(true);
    try {
      const targetCode = normalizeShiftCode(assignTargetShift);
      const employeeIds = [...selectedEmployees];

      assignEmployeesToShift(targetCode, employeeIds);
      const targetShiftObj = shifts.find((s) => s.shift_code === targetCode);

      notify.success(
        `Updated assignments: ${employeeIds.length} employee(s) assigned to ${targetShiftObj?.name || targetCode}.`
      );
      setIsAssignModalOpen(false);
    } catch (err) {
      notify.error(err.message || 'Failed to save shift assignments');
    } finally {
      setIsSavingAssign(false);
    }
  };

  // Handle Instant Inline Shift Reassignment for an individual employee
  const handleInlineReassign = async (empId, newShiftCode) => {
    try {
      const code = normalizeShiftCode(newShiftCode);
      reassignEmployeeShift(empId, code);

      const targetShiftObj = shifts.find((s) => s.shift_code === code);
      const emp = employees.find((e) => e.id === empId);

      notify.success(
        `Reassigned ${emp?.name || 'Worker'} to ${targetShiftObj?.name || code} (${targetShiftObj?.startTime} – ${targetShiftObj?.endTime}).`
      );
    } catch (err) {
      notify.error(err.message || 'Failed to reassign shift');
    }
  };

  // Filtered Roster Employees for the Main Table
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      const q = search.toLowerCase();
      const matchesSearch =
        emp.name.toLowerCase().includes(q) ||
        (emp.employee_code && emp.employee_code.toLowerCase().includes(q)) ||
        (emp.role && emp.role.toLowerCase().includes(q));

      const empDept = normalizeDepartmentCode(emp.department_code || emp.department);
      const matchesDept = deptFilter ? empDept === deptFilter : true;

      const empShift = normalizeShiftCode(emp.shift_id);
      const matchesShift = shiftFilter ? empShift === shiftFilter : true;

      return matchesSearch && matchesDept && matchesShift;
    });
  }, [employees, search, deptFilter, shiftFilter]);

  // Filtered Employees inside the Assignment Modal
  const assignModalFilteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      if (emp.status === 'TERMINATED') return false;
      const q = assignSearch.toLowerCase();
      const matchesSearch =
        emp.name.toLowerCase().includes(q) ||
        (emp.employee_code && emp.employee_code.toLowerCase().includes(q)) ||
        (emp.role && emp.role.toLowerCase().includes(q));

      const empDept = normalizeDepartmentCode(emp.department_code || emp.department);
      const matchesDept = assignDeptFilter ? empDept === assignDeptFilter : true;

      return matchesSearch && matchesDept;
    });
  }, [employees, assignSearch, assignDeptFilter]);

  const toggleModalEmployee = (empId) => {
    setSelectedEmployees((prev) => {
      const next = new Set(prev);
      next.has(empId) ? next.delete(empId) : next.add(empId);
      return next;
    });
  };

  const selectAllModalFiltered = () => {
    setSelectedEmployees((prev) => {
      const next = new Set(prev);
      assignModalFilteredEmployees.forEach((e) => next.add(e.id));
      return next;
    });
  };

  const deselectAllModalFiltered = () => {
    setSelectedEmployees((prev) => {
      const next = new Set(prev);
      assignModalFilteredEmployees.forEach((e) => next.delete(e.id));
      return next;
    });
  };

  // Helper icons per shift
  const getShiftIcon = (code) => {
    return <Clock size={20} aria-label={`${code} shift`} />;
  };

  return (
    <div className="shift-page animate-fade-in">
      {/* ── Page Header ── */}
      <div className="shift-page__header">
        <h1 className="page-title">Shift Management</h1>

        <div className="shift-page__header-actions">
          <button
            id="open-add-shift-btn"
            className="btn btn--primary"
            onClick={() => {
              resetAddShiftForm();
              setIsAddShiftModalOpen(true);
            }}
          >
            <span aria-hidden="true">+</span> Add Shift
          </button>
          <button
            id="open-timing-settings-btn"
            className="btn btn--secondary"
            onClick={() => openTimingModal(shifts[0] || FACTORY_SHIFTS[0])}
          >
            <Clock size={16} /> Edit Shift Timings
          </button>
          <button
            id="open-assign-employees-btn"
            className="btn btn--primary"
            onClick={() => openAssignModal('MORN')}
          >
            <UserPlus size={16} /> Assign Employees
          </button>
        </div>
      </div>

      {/* ── SHIFT SUMMARY CARDS ── */}
      <div className="shift-summary-grid">
        {shifts.map((shift) => {
          const code = normalizeShiftCode(shift.shift_code || shift.id);
          const cardType =
            code === 'MORN' ? 'morning' : code === 'EVE' ? 'evening' : 'general';

          return (
            <div key={shift.id || code} className={`shift-card shift-card--${cardType}`}>
              <div>
                <div className="shift-card__top">
                  <div className="shift-card__icon-wrap">{getShiftIcon(code)}</div>
                  <span className="shift-card__badge">{code}</span>
                </div>

                <h3 className="shift-card__name">{shift.name}</h3>

                <div className="shift-card__time">
                  <Clock size={15} />
                  <span>
                    {shift.startTime} – {shift.endTime}
                  </span>
                </div>

                <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-3)', lineHeight: 1.4 }}>
                  {shift.description || 'Core factory operational shift.'}
                </p>

                <div className="shift-card__stats">
                  <div className="shift-card__stat-item">
                    <span>Assigned Workforce</span>
                    <span className="shift-card__stat-val">
                      {shift.activeWorkers ?? 0} Workers
                    </span>
                  </div>
                  <div className="shift-card__stat-item">
                    <span>Break Duration</span>
                    <span className="shift-card__stat-val">
                      {shift.breakDurationMins || 30} mins
                    </span>
                  </div>
                  <div className="shift-card__stat-item">
                    <span>OT Grace Buffer</span>
                    <span className="shift-card__stat-val">
                      +{shift.overtimeBufferMins || 15}m
                    </span>
                  </div>
                </div>
              </div>

              <div className="shift-card__actions">
                <button
                  className="btn btn--primary btn--sm"
                  style={{ flex: 1 }}
                  onClick={() => openAssignModal(code)}
                >
                  <UserPlus size={14} /> Assign Staff
                </button>
                <button
                  className="btn btn--outline btn--sm"
                  onClick={() => openTimingModal(shift)}
                  title="Configure start and end timings"
                >
                  <Edit2 size={14} /> Timings
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── 2. FILTER & CONTROLS TOOLBAR ── */}
      <div className="shift-controls">
        <div className="shift-controls__left">
          {/* Search box */}
          <div className="shift-controls__search">
            <Search size={15} className="shift-controls__search-icon" />
            <input
              type="text"
              className="form-input"
              placeholder="Search by worker name, ID, or role..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* Department Filter (HR, IT, Factory) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Building2 size={15} className="text-indigo" />
            <select
              className="form-input form-select"
              style={{ width: 'auto' }}
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
            >
              <option value="">All Departments</option>
              <option value="HR">HR Department</option>
              <option value="IT">IT Department</option>
              <option value="FACTORY">Factory Department</option>
            </select>
          </div>

          {/* Shift Filter (Morning, Evening, General) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Filter size={15} className="text-amber" />
            <select
              className="form-input form-select"
              style={{ width: 'auto' }}
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
            >
              <option value="">All Shifts</option>
              {shifts.map((shift) => (
                <option key={shift.shift_code} value={shift.shift_code}>{shift.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>
          Showing <strong>{filteredEmployees.length}</strong> of {employees.length} workers
        </div>
      </div>

      {/* ── 3. WORKFORCE SHIFT ASSIGNMENT ROSTER ── */}
      <Card padding="none">
        <div className="table-responsive">
          <table className="dt">
            <thead className="dt__head">
              <tr>
                <th className="dt__th">Worker Details</th>
                <th className="dt__th">Employee ID</th>
                <th className="dt__th">Department</th>
                <th className="dt__th">Assigned Shift</th>
                <th className="dt__th">Quick Reassign Shift</th>
                <th className="dt__th">Status</th>
                <th className="dt__th" style={{ textAlign: 'right' }}>Direct Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: 'var(--color-text-muted)' }}>
                    No workforce records found matching the selected filters.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => {
                  const empDept = normalizeDepartmentCode(emp.department_code || emp.department);
                  const empShift = normalizeShiftCode(emp.shift_id);
                  const shiftObj = shifts.find((s) => s.shift_code === empShift) || FACTORY_SHIFTS[0];

                  return (
                    <tr key={emp.id} className="dt__row">
                      {/* Name & Role */}
                      <td className="dt__td">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <Avatar name={emp.name} size="sm" />
                          <div>
                            <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>
                              {emp.name}
                            </span>
                            <span style={{ display: 'block', fontSize: '12px', color: 'var(--color-text-muted)' }}>
                              {emp.role || 'Factory Staff'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Code */}
                      <td className="dt__td font-mono" style={{ fontSize: '13px' }}>
                        <code>{emp.employee_code || emp.id}</code>
                      </td>

                      {/* Department */}
                      <td className="dt__td">
                        <span className="shift-table-text">
                          {getDepartmentName(empDept)}
                        </span>
                      </td>

                      {/* Assigned Shift */}
                      <td className="dt__td">
                        <span className="shift-table-text">
                          {shiftObj?.name || empShift}
                        </span>
                      </td>

                      {/* Inline Quick Shift Reassign */}
                      <td className="dt__td">
                        <select
                          className="form-input form-select"
                          style={{ width: '190px', padding: '4px 8px', fontSize: '12px' }}
                          value={empShift}
                          onChange={(e) => handleInlineReassign(emp.id, e.target.value)}
                        >
                          {shifts.map((shift) => (
                            <option key={shift.shift_code} value={shift.shift_code}>
                              {shift.name} ({shift.startTime} - {shift.endTime})
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Status */}
                      <td className="dt__td">
                        <Badge
                          variant={
                            emp.status === 'ACTIVE'
                              ? 'success'
                              : emp.status === 'ON_LEAVE'
                              ? 'warning'
                              : 'danger'
                          }
                        >
                          {emp.status}
                        </Badge>
                      </td>

                      {/* Action */}
                      <td className="dt__td" style={{ textAlign: 'right' }}>
                        <button
                          className="btn btn--outline btn--sm"
                          onClick={() => openAssignModal(empShift)}
                          title={`Manage all employees in ${shiftObj?.name}`}
                        >
                          <ArrowRightLeft size={13} /> Manage
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ── MODAL 1: ADD SHIFT ── */}
      <Modal
        isOpen={isAddShiftModalOpen}
        onClose={() => setIsAddShiftModalOpen(false)}
        title="Add Shift"
        size="md"
        footer={
          <>
            <button type="button" className="btn btn--secondary" onClick={() => setIsAddShiftModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="add-shift-form" className="btn btn--primary" disabled={isSavingAddShift}>
              {isSavingAddShift ? 'Saving...' : 'Save Shift'}
            </button>
          </>
        }
      >
        <form id="add-shift-form" onSubmit={handleAddShift} className="modal-emp-form">
          {addShiftErrors.general && <div className="shift-form-error"><AlertCircle size={16} />{addShiftErrors.general}</div>}
          <div className="form-row-2">
            <div>
              <label className="form-label">Shift Name <span className="text-rose">*</span></label>
              <input className="form-input" value={addShiftForm.name} onChange={(e) => setAddShiftForm((p) => ({ ...p, name: e.target.value }))} required />
            </div>
            <div>
              <label className="form-label">Shift Code <span className="text-rose">*</span></label>
              <input className="form-input font-mono" value={addShiftForm.shift_code} onChange={(e) => setAddShiftForm((p) => ({ ...p, shift_code: e.target.value }))} required />
              {addShiftErrors.shift_code && <span className="shift-form-field-error">{addShiftErrors.shift_code}</span>}
            </div>
          </div>
          <div className="form-row-2">
            <div>
              <label className="form-label">Start Time <span className="text-rose">*</span></label>
              <input type="time" className="form-input font-mono" value={addShiftForm.startTime} onChange={(e) => setAddShiftForm((p) => ({ ...p, startTime: e.target.value }))} required />
            </div>
            <div>
              <label className="form-label">End Time <span className="text-rose">*</span></label>
              <input type="time" className="form-input font-mono" value={addShiftForm.endTime} onChange={(e) => setAddShiftForm((p) => ({ ...p, endTime: e.target.value }))} required />
            </div>
          </div>
          <div className="form-row-2">
            <div>
              <label className="form-label">Break Duration (minutes) <span className="text-rose">*</span></label>
              <input type="number" min="0" className="form-input font-mono" value={addShiftForm.breakDurationMins} onChange={(e) => setAddShiftForm((p) => ({ ...p, breakDurationMins: e.target.value }))} required />
            </div>
            <div>
              <label className="form-label">Overtime Grace Buffer (minutes) <span className="text-rose">*</span></label>
              <input type="number" min="0" className="form-input font-mono" value={addShiftForm.overtimeBufferMins} onChange={(e) => setAddShiftForm((p) => ({ ...p, overtimeBufferMins: e.target.value }))} required />
            </div>
          </div>
        </form>
      </Modal>

      {/* ── MODAL 2: EDIT SHIFT TIMINGS ── */}
      <Modal
        isOpen={isTimingModalOpen}
        onClose={() => setIsTimingModalOpen(false)}
        title={`Edit Shift Timings & Rules: ${timingForm.name}`}
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setIsTimingModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-shift-timings-form"
              className="btn btn--primary"
              disabled={isSavingTiming}
            >
              {isSavingTiming ? 'Saving...' : 'Save Shift Timings'}
            </button>
          </>
        }
      >
        <form
          id="edit-shift-timings-form"
          onSubmit={handleSaveTimings}
          className="modal-emp-form"
        >
          {timingErrors.general && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 14px',
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '8px',
                color: '#f87171',
                fontSize: '13px',
              }}
            >
              <AlertCircle size={16} />
              <span>{timingErrors.general}</span>
            </div>
          )}

          <div className="form-row-2">
            <div>
              <label className="form-label">Shift Selection</label>
              <select
                className="form-input form-select"
                value={timingForm.shift_code}
                onChange={(e) => {
                  const target = shifts.find((s) => s.shift_code === e.target.value) || FACTORY_SHIFTS[0];
                  setTimingForm((prev) => ({
                    ...prev,
                    shift_code: target.shift_code,
                    name: target.name,
                    startTime: target.startTime,
                    endTime: target.endTime,
                    breakDurationMins: target.breakDurationMins || 30,
                    overtimeBufferMins: target.overtimeBufferMins || 15,
                    maxOtHours: target.maxOtHours || 4,
                  }));
                  setTimingErrors({});
                }}
              >
                {shifts.map((shift) => (
                  <option key={shift.shift_code} value={shift.shift_code}>{shift.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label">Shift Display Name</label>
              <input
                type="text"
                className="form-input"
                value={timingForm.name}
                disabled
              />
            </div>
          </div>

          <div className="form-row-2">
            <div>
              <label className="form-label">
                Start Time <span className="text-rose">*</span>
              </label>
              <input
                type="time"
                className="form-input font-mono"
                value={timingForm.startTime}
                onChange={(e) => setTimingForm((p) => ({ ...p, startTime: e.target.value }))}
                required
              />
            </div>

            <div>
              <label className="form-label">
                End Time <span className="text-rose">*</span>
              </label>
              <input
                type="time"
                className="form-input font-mono"
                value={timingForm.endTime}
                onChange={(e) => setTimingForm((p) => ({ ...p, endTime: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="form-row-2">
            <div>
              <label className="form-label">Break Duration (Minutes) <span className="text-rose">*</span></label>
              <input
                type="number"
                min="0"
                max="120"
                className="form-input font-mono"
                value={timingForm.breakDurationMins}
                onChange={(e) => setTimingForm((p) => ({ ...p, breakDurationMins: e.target.value }))}
                required
              />
            </div>

            <div>
              <label className="form-label">Overtime Grace Buffer (Mins) <span className="text-rose">*</span></label>
              <input
                type="number"
                min="0"
                max="60"
                className="form-input font-mono"
                value={timingForm.overtimeBufferMins}
                onChange={(e) => setTimingForm((p) => ({ ...p, overtimeBufferMins: e.target.value }))}
                required
              />
            </div>
          </div>

          <div>
            <label className="form-label">Daily Overtime Cap (Hours)</label>
            <input
              type="number"
              step="0.5"
              min="0"
              max="12"
              className="form-input font-mono"
              value={timingForm.maxOtHours}
              onChange={(e) => setTimingForm((p) => ({ ...p, maxOtHours: e.target.value }))}
            />
          </div>
        </form>
      </Modal>

      {/* ── MODAL 3: BULK ASSIGN EMPLOYEES TO SHIFT ── */}
      <Modal
        isOpen={isAssignModalOpen}
        onClose={() => setIsAssignModalOpen(false)}
        title="Assign Workforce to Shift"
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setIsAssignModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="assign-workforce-form"
              className="btn btn--primary"
              disabled={isSavingAssign}
            >
              {isSavingAssign ? 'Saving...' : `Save Assignments (${selectedEmployees.size})`}
            </button>
          </>
        }
      >
        <form
          id="assign-workforce-form"
          onSubmit={handleSaveAssignments}
          className="modal-emp-form"
        >
          {/* Shift target selector */}
          <div>
            <label className="form-label">
              Target Shift <span className="text-rose">*</span>
            </label>
            <select
              className="form-input form-select"
              value={assignTargetShift}
              onChange={(e) => {
                const newTarget = e.target.value;
                setAssignTargetShift(newTarget);
                // Pre-populate with currently assigned employees for this newly selected shift
                const current = new Set(
                  employees
                    .filter((emp) => normalizeShiftCode(emp.shift_id) === newTarget && emp.status !== 'TERMINATED')
                    .map((emp) => emp.id)
                );
                setSelectedEmployees(current);
              }}
            >
              {shifts.map((shift) => (
                <option key={shift.shift_code} value={shift.shift_code}>
                  {shift.name} ({shift.startTime} – {shift.endTime})
                </option>
              ))}
            </select>
          </div>

          {/* Filtering within the assignment modal */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--color-text-muted)',
                }}
              />
              <input
                type="text"
                className="form-input"
                style={{ paddingLeft: '32px', fontSize: '13px' }}
                placeholder="Search staff..."
                value={assignSearch}
                onChange={(e) => setAssignSearch(e.target.value)}
              />
            </div>

            <select
              className="form-input form-select"
              style={{ fontSize: '13px' }}
              value={assignDeptFilter}
              onChange={(e) => setAssignDeptFilter(e.target.value)}
            >
              <option value="">All Departments</option>
              <option value="HR">HR Department</option>
              <option value="IT">IT Department</option>
              <option value="FACTORY">Factory Department</option>
            </select>
          </div>

          {/* Selection controls */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
              <strong>{selectedEmployees.size}</strong> worker(s) assigned
            </span>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={selectAllModalFiltered}
              >
                <CheckSquare size={13} /> Select Filtered
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={deselectAllModalFiltered}
              >
                <Square size={13} /> Deselect Filtered
              </button>
            </div>
          </div>

          {/* Worker List */}
          <div className="assign-modal-worker-list">
            {assignModalFilteredEmployees.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '13px' }}>
                No active employees found matching criteria.
              </div>
            ) : (
              assignModalFilteredEmployees.map((emp) => {
                const isChecked = selectedEmployees.has(emp.id);
                const deptCode = normalizeDepartmentCode(emp.department_code || emp.department);
                const currentShift = normalizeShiftCode(emp.shift_id);

                return (
                  <label
                    key={emp.id}
                    className={`assign-modal-worker-row ${
                      isChecked ? 'assign-modal-worker-row--selected' : ''
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleModalEmployee(emp.id)}
                    />
                    <Avatar name={emp.name} size="sm" />
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontWeight: 600, fontSize: '13px' }}>{emp.name}</span>
                        <code style={{ fontSize: '11px', background: 'var(--color-surface-sunken)', padding: '1px 5px', borderRadius: '3px' }}>
                          {emp.employee_code || emp.id}
                        </code>
                        <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                          · {getDepartmentName(deptCode)}
                        </span>
                      </div>
                      <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', display: 'block' }}>
                        {emp.role} {emp.shift_id && `(Current: ${currentShift})`}
                      </span>
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
