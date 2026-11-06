import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ROUTES } from '@router/routes';
import { useNotification } from '@context/NotificationContext';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import shiftService from '@api/shiftService';
import employeeService from '@api/employeeService';
import { parseApiError } from '@utils/errorHandler';
import Card from '@components/common/Card';
import Spinner from '@components/feedback/Spinner';
import Avatar from '@components/common/Avatar';
import Badge from '@components/common/Badge';
import FormActions from '@components/forms/FormActions';
import { normalizeShiftCode, normalizeDepartmentCode, getDepartmentName } from '@config/factoryConfig';
import { Search, Building2, Filter, Users, Clock, CheckSquare, Square } from 'lucide-react';
import './ShiftAssignPage.css';

export default function ShiftAssignPage() {
  const { id }     = useParams();
  const navigate   = useNavigate();
  const { notify } = useNotification();
  const { assignEmployeesToShift } = useAttendanceSystem();

  const [shift, setShift]           = useState(null);
  const [employees, setEmployees]   = useState([]);
  const [selected, setSelected]     = useState(new Set());
  const [deptFilter, setDeptFilter] = useState('');
  const [search, setSearch]         = useState('');
  const [isLoading, setLoading]     = useState(true);
  const [isSaving, setSaving]       = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [shiftData, empData] = await Promise.all([
          shiftService.getShift(id),
          employeeService.getEmployees({ limit: 100 }),
        ]);
        setShift(shiftData);
        const empList = empData.data ?? [];
        setEmployees(empList);

        // Pre-select employees assigned to this shift
        const targetShiftId = shiftData.id;
        const targetShiftCode = normalizeShiftCode(shiftData.shift_code || shiftData.name);
        const initialSelected = new Set(
          empList
            .filter((e) => (
              e.shift_id === targetShiftId ||
              e.shiftId === targetShiftId ||
              e.shift_id === shiftData.shift_code ||
              normalizeShiftCode(e.shift_id) === targetShiftCode
            ))
            .map((e) => e.employee_code || e.id)
        );
        setSelected(initialSelected);
      } catch (err) {
        notify.error(parseApiError(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      if (emp.status === 'TERMINATED') return false; // Prevent assigning terminated employees
      const q = search.toLowerCase();
      const matchesSearch =
        emp.name.toLowerCase().includes(q) ||
        (emp.role && emp.role.toLowerCase().includes(q)) ||
        (emp.employee_code && emp.employee_code.toLowerCase().includes(q));

      const empDept = normalizeDepartmentCode(emp.department_code || emp.department);
      const matchesDept = deptFilter ? empDept === deptFilter : true;

      return matchesSearch && matchesDept;
    });
  }, [employees, search, deptFilter]);

  function toggleEmployee(empId) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(empId) ? next.delete(empId) : next.add(empId);
      return next;
    });
  }

  function handleSelectAllFiltered() {
    setSelected((prev) => {
      const next = new Set(prev);
      filteredEmployees.forEach((e) => next.add(e.id));
      return next;
    });
  }

  function handleDeselectAllFiltered() {
    setSelected((prev) => {
      const next = new Set(prev);
      filteredEmployees.forEach((e) => next.delete(e.id));
      return next;
    });
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const employeeIds = [...selected];
      await shiftService.assignShift(id, employeeIds);
      assignEmployeesToShift(id, employeeIds);
      notify.success(`Shift assignments updated: ${employeeIds.length} employee(s) assigned to ${shift?.name || 'shift'}.`);
      navigate(ROUTES.HR.SHIFTS);
    } catch (err) {
      notify.error(parseApiError(err));
    } finally {
      setSaving(false);
    }
  }

  if (isLoading) return <div className="full-page-center"><Spinner size="lg" /></div>;

  return (
    <div className="shift-assign animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Assign Employees to Shift</h1>
          <p className="page-subtitle">
            {shift?.name} ({shift?.startTime} – {shift?.endTime}) · <strong>{selected.size}</strong> total employee(s) assigned
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1', minWidth: '220px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
          <input
            type="text"
            className="form-input"
            style={{ paddingLeft: '36px' }}
            placeholder="Search workers by name, code or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Building2 size={16} className="text-indigo" />
          <select
            className="form-input form-select"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            style={{ width: 'auto' }}
          >
            <option value="">All Departments (3)</option>
            <option value="HR">HR Department</option>
            <option value="IT">IT Department</option>
            <option value="FACTORY">Factory Department</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          <button type="button" className="btn btn--outline btn--sm" onClick={handleSelectAllFiltered}>
            <CheckSquare size={14} /> Select Filtered
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={handleDeselectAllFiltered}>
            <Square size={14} /> Deselect Filtered
          </button>
        </div>
      </div>

      <form onSubmit={handleSave}>
        <Card padding={false}>
          <Card.Header>
            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>Workforce Roster ({filteredEmployees.length} matching)</h3>
              <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                Showing active employees in HR, IT, and Factory departments
              </span>
            </div>
          </Card.Header>
          <Card.Body>
            <div className="shift-assign__list">
              {filteredEmployees.length === 0 ? (
                <div style={{ padding: '32px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                  No active employees found matching the filter criteria.
                </div>
              ) : (
                filteredEmployees.map((emp) => {
                  const isChecked = selected.has(emp.id);
                  const deptCode = normalizeDepartmentCode(emp.department_code || emp.department);
                  return (
                    <label
                      key={emp.id}
                      className={`shift-assign__row ${isChecked ? 'shift-assign__row--selected' : ''}`}
                    >
                      <input
                        type="checkbox"
                        className="shift-assign__checkbox"
                        checked={isChecked}
                        onChange={() => toggleEmployee(emp.id)}
                        id={`assign-emp-${emp.id}`}
                      />
                      <Avatar name={emp.name} size="sm" />
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span className="shift-assign__name">{emp.name}</span>
                          <code style={{ fontSize: '11px', background: 'var(--color-surface-sunken)', padding: '2px 6px', borderRadius: '4px' }}>
                            {emp.employee_code || emp.id}
                          </code>
                          <Badge variant={deptCode === 'HR' ? 'purple' : deptCode === 'IT' ? 'blue' : 'amber'}>
                            {getDepartmentName(deptCode)}
                          </Badge>
                        </div>
                        <p className="shift-assign__dept" style={{ marginTop: '2px' }}>
                          {emp.role || 'Production Staff'}
                        </p>
                      </div>
                      {emp.shift_id && (
                        <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={12} />
                          <span>Current: {emp.shift_id}</span>
                        </div>
                      )}
                    </label>
                  );
                })
              )}
            </div>
          </Card.Body>
        </Card>

        <FormActions
          isLoading={isSaving}
          submitLabel={`Save Assignments (${selected.size} Workers)`}
          onCancel={() => navigate(ROUTES.HR.SHIFTS)}
        />
      </form>
    </div>
  );
}
