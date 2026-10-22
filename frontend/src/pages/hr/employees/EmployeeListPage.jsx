import { useState, useMemo } from 'react';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import Modal from '@components/feedback/Modal';
import ConfirmDialog from '@components/feedback/ConfirmDialog';
import Badge from '@components/common/Badge';
import Avatar from '@components/common/Avatar';
import Card from '@components/common/Card';
import TablePagination from '@components/tables/TablePagination';
import {
  Search,
  UserPlus,
  Trash2,
  Building2,
  Clock,
  Filter,
  DollarSign,
  Briefcase,
  Phone,
  Mail,
  Lock,
} from 'lucide-react';
import './EmployeeListPage.css';

export default function EmployeeListPage() {
  const { notify } = useNotification();
  const { employees, addEmployee, deleteEmployee, departments, shifts } = useAttendanceSystem();

  // Search and filters
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [salaryTypeFilter, setSalaryTypeFilter] = useState('');

  // Pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Form State for Add Employee
  const nextCodeNum = 100 + employees.length + 1;
  const initialForm = {
    employee_code: `EMP-0${nextCodeNum}`,
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    role: '',
    department_code: departments[0]?.department_code || 'PROD-LINE-A',
    shift_id: shifts[0]?.shift_code || 'SH-01-MORN',
    salary_type: 'Hourly',
    base_salary: 28.00,
    password: 'FactoryPass123!',
  };

  const [form, setForm] = useState(initialForm);
  const [formErrors, setFormErrors] = useState({});

  // Filtered employees list
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      const q = search.toLowerCase();
      const matchesSearch =
        emp.name.toLowerCase().includes(q) ||
        emp.employee_code.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        emp.role.toLowerCase().includes(q);

      const matchesDept = deptFilter ? emp.department_code === deptFilter : true;
      const matchesSalaryType = salaryTypeFilter ? emp.salary_type === salaryTypeFilter : true;

      return matchesSearch && matchesDept && matchesSalaryType;
    });
  }, [employees, search, deptFilter, salaryTypeFilter]);

  // Paginated slice
  const total = filteredEmployees.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const paginatedEmployees = useMemo(() => {
    const start = (page - 1) * limit;
    return filteredEmployees.slice(start, start + limit);
  }, [filteredEmployees, page, limit]);

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === 'base_salary' ? parseFloat(value) || 0 : value,
    }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validateForm = () => {
    const errs = {};
    if (!form.employee_code.trim()) errs.employee_code = 'Employee Code is required';
    if (!form.firstName.trim()) errs.firstName = 'First Name is required';
    if (!form.lastName.trim()) errs.lastName = 'Last Name is required';
    if (!form.email.trim()) errs.email = 'Corporate Email is required';
    if (!form.role.trim()) errs.role = 'Role / Position is required';
    if (!form.base_salary || form.base_salary <= 0) errs.base_salary = 'Enter a valid positive salary';
    if (!form.password || form.password.length < 6) errs.password = 'Password must be at least 6 characters';
    return errs;
  };

  const handleCreateEmployee = (e) => {
    e.preventDefault();
    const errs = validateForm();
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    const fullName = `${form.firstName.trim()} ${form.lastName.trim()}`;
    const newRecord = {
      id: `emp-${Date.now()}`,
      employee_code: form.employee_code.trim().toUpperCase(),
      name: fullName,
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim() || '+1 555-0100',
      department_code: form.department_code,
      shift_id: form.shift_id,
      role: form.role.trim(),
      salary_type: form.salary_type,
      base_salary: form.base_salary,
      status: 'ACTIVE',
    };

    addEmployee(newRecord);
    notify.success(`Employee ${newRecord.employee_code} (${newRecord.name}) added successfully!`);
    setIsModalOpen(false);
    setForm(initialForm);
    setFormErrors({});
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    deleteEmployee(deleteTarget.id);
    notify.info(`Employee record ${deleteTarget.employee_code} deleted.`);
    setDeleteTarget(null);
  };

  return (
    <div className="emp-page animate-fade-in">
      {/* Header */}
      <div className="emp-page__header">
        <div>
          <h1 className="page-title">Employee Master Registry</h1>
          <p className="page-subtitle">
            Manage factory workforce profiles, department assignments, shift bindings, and payroll structures
          </p>
        </div>

        <button
          className="btn btn--primary"
          onClick={() => {
            setForm({
              ...initialForm,
              employee_code: `EMP-0${100 + employees.length + 1}`,
            });
            setIsModalOpen(true);
          }}
        >
          <UserPlus size={16} /> Add Employee
        </button>
      </div>

      {/* Filter / Search Bar */}
      <div className="emp-filters-bar">
        <div className="search-field">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search by code, worker name, email, or role..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className="filter-dropdowns">
          <div className="select-wrapper">
            <Building2 size={14} className="select-icon" />
            <select
              className="filter-select"
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.department_code}>
                  {d.department_code} ({d.name})
                </option>
              ))}
            </select>
          </div>

          <div className="select-wrapper">
            <Filter size={14} className="select-icon" />
            <select
              className="filter-select"
              value={salaryTypeFilter}
              onChange={(e) => {
                setSalaryTypeFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Compensation</option>
              <option value="Hourly">Hourly Rate</option>
              <option value="Monthly">Monthly Fixed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Employees Data Table */}
      <Card padding="none">
        <div className="table-responsive">
          <table className="dt">
            <thead className="dt__head">
              <tr>
                <th className="dt__th">Employee Code</th>
                <th className="dt__th">Full Name</th>
                <th className="dt__th">Department Code</th>
                <th className="dt__th">Shift ID</th>
                <th className="dt__th">Compensation</th>
                <th className="dt__th">Base Salary</th>
                <th className="dt__th">Status</th>
                <th className="dt__th" style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedEmployees.length === 0 ? (
                <tr>
                  <td colSpan={8} className="dt__empty">
                    No employees matching the current search criteria.
                  </td>
                </tr>
              ) : (
                paginatedEmployees.map((emp) => (
                  <tr key={emp.id} className="dt__row">
                    <td className="dt__td">
                      <code className="emp-code-pill font-mono font-bold text-indigo">
                        {emp.employee_code}
                      </code>
                    </td>
                    <td className="dt__td">
                      <div className="emp-cell">
                        <Avatar name={emp.name} size="sm" />
                        <div>
                          <p className="emp-cell__name">{emp.name}</p>
                          <p className="emp-cell__role">{emp.role}</p>
                        </div>
                      </div>
                    </td>
                    <td className="dt__td">
                      <span className="dept-code-tag">{emp.department_code}</span>
                    </td>
                    <td className="dt__td">
                      <span className="shift-badge-pill">
                        <Clock size={12} /> {emp.shift_id}
                      </span>
                    </td>
                    <td className="dt__td">
                      <span className={`salary-type-pill salary-type-pill--${emp.salary_type.toLowerCase()}`}>
                        {emp.salary_type}
                      </span>
                    </td>
                    <td className="dt__td font-mono" style={{ fontWeight: 600 }}>
                      {emp.salary_type === 'Hourly'
                        ? `$${Number(emp.base_salary).toFixed(2)} / hr`
                        : `$${Number(emp.base_salary).toLocaleString('en-US', { minimumFractionDigits: 2 })} / mo`}
                    </td>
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
                    <td className="dt__td" style={{ textAlign: 'right' }}>
                      <button
                        className="btn-icon-danger"
                        title="Delete Employee"
                        onClick={() => setDeleteTarget(emp)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          page={page}
          totalPages={totalPages}
          total={total}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={(newLimit) => {
            setLimit(newLimit);
            setPage(1);
          }}
        />
      </Card>

      {/* ── Interactive "Add Employee" Modal ── */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Register New Factory Employee"
      >
        <form onSubmit={handleCreateEmployee} className="modal-emp-form">
          <div className="form-row-2">
            <div>
              <label className="form-label">
                Employee Code <span className="text-rose">*</span>
              </label>
              <input
                type="text"
                name="employee_code"
                className={`form-input font-mono ${formErrors.employee_code ? 'form-input--error' : ''}`}
                value={form.employee_code}
                onChange={handleFormChange}
                placeholder="EMP-0113"
              />
              {formErrors.employee_code && <span className="form-error">{formErrors.employee_code}</span>}
            </div>

            <div>
              <label className="form-label">
                Department Code <span className="text-rose">*</span>
              </label>
              <select
                name="department_code"
                className="form-input form-select"
                value={form.department_code}
                onChange={handleFormChange}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.department_code}>
                    {d.department_code} — {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row-2">
            <div>
              <label className="form-label">
                First Name <span className="text-rose">*</span>
              </label>
              <input
                type="text"
                name="firstName"
                className={`form-input ${formErrors.firstName ? 'form-input--error' : ''}`}
                value={form.firstName}
                onChange={handleFormChange}
                placeholder="e.g. John"
              />
              {formErrors.firstName && <span className="form-error">{formErrors.firstName}</span>}
            </div>

            <div>
              <label className="form-label">
                Last Name <span className="text-rose">*</span>
              </label>
              <input
                type="text"
                name="lastName"
                className={`form-input ${formErrors.lastName ? 'form-input--error' : ''}`}
                value={form.lastName}
                onChange={handleFormChange}
                placeholder="e.g. Doe"
              />
              {formErrors.lastName && <span className="form-error">{formErrors.lastName}</span>}
            </div>
          </div>

          <div className="form-row-2">
            <div>
              <label className="form-label">
                Corporate Email <span className="text-rose">*</span>
              </label>
              <div className="input-with-icon">
                <Mail size={15} className="input-icon" />
                <input
                  type="email"
                  name="email"
                  className={`form-input has-icon ${formErrors.email ? 'form-input--error' : ''}`}
                  value={form.email}
                  onChange={handleFormChange}
                  placeholder="john.doe@factory.internal"
                />
              </div>
              {formErrors.email && <span className="form-error">{formErrors.email}</span>}
            </div>

            <div>
              <label className="form-label">Phone Number</label>
              <div className="input-with-icon">
                <Phone size={15} className="input-icon" />
                <input
                  type="tel"
                  name="phone"
                  className="form-input has-icon"
                  value={form.phone}
                  onChange={handleFormChange}
                  placeholder="+1 555-0199"
                />
              </div>
            </div>
          </div>

          <div className="form-row-2">
            <div>
              <label className="form-label">
                Factory Role / Title <span className="text-rose">*</span>
              </label>
              <div className="input-with-icon">
                <Briefcase size={15} className="input-icon" />
                <input
                  type="text"
                  name="role"
                  className={`form-input has-icon ${formErrors.role ? 'form-input--error' : ''}`}
                  value={form.role}
                  onChange={handleFormChange}
                  placeholder="Assembly Specialist, QA Inspector..."
                />
              </div>
              {formErrors.role && <span className="form-error">{formErrors.role}</span>}
            </div>

            <div>
              <label className="form-label">
                Assigned Shift ID <span className="text-rose">*</span>
              </label>
              <select
                name="shift_id"
                className="form-input form-select"
                value={form.shift_id}
                onChange={handleFormChange}
              >
                {shifts.map((s) => (
                  <option key={s.id} value={s.shift_code}>
                    {s.shift_code} ({s.name})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row-2">
            <div>
              <label className="form-label">Salary Compensation Type</label>
              <select
                name="salary_type"
                className="form-input form-select"
                value={form.salary_type}
                onChange={handleFormChange}
              >
                <option value="Hourly">Hourly Rate</option>
                <option value="Monthly">Monthly Fixed Salary</option>
              </select>
            </div>

            <div>
              <label className="form-label">
                Base Salary ({form.salary_type === 'Hourly' ? '$/hour' : '$/month'}) <span className="text-rose">*</span>
              </label>
              <div className="input-with-icon">
                <DollarSign size={15} className="input-icon" />
                <input
                  type="number"
                  step={form.salary_type === 'Hourly' ? '0.25' : '50'}
                  name="base_salary"
                  className={`form-input has-icon ${formErrors.base_salary ? 'form-input--error' : ''}`}
                  value={form.base_salary}
                  onChange={handleFormChange}
                />
              </div>
              {formErrors.base_salary && <span className="form-error">{formErrors.base_salary}</span>}
            </div>
          </div>

          <div>
            <label className="form-label">
              Initial Portal Password <span className="text-rose">*</span>
            </label>
            <div className="input-with-icon">
              <Lock size={15} className="input-icon" />
              <input
                type="text"
                name="password"
                className={`form-input has-icon ${formErrors.password ? 'form-input--error' : ''}`}
                value={form.password}
                onChange={handleFormChange}
              />
            </div>
            {formErrors.password && <span className="form-error">{formErrors.password}</span>}
            <small style={{ color: 'var(--color-text-muted)', fontSize: '11px', marginTop: '4px', display: 'block' }}>
              Worker can change this upon first login to the mobile or hardware terminal.
            </small>
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn--primary">
              <UserPlus size={16} /> Register Employee
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Remove Employee from Registry"
        message={`Are you sure you want to delete ${deleteTarget?.name} (${deleteTarget?.employee_code})? This will deactivate their hardware badge and remove portal access.`}
        confirmLabel="Confirm Delete"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
