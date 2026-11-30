import { useState, useMemo } from 'react';
import { ROLES } from '@config/roles';
import { useAuth } from '@auth/useAuth';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import {
  getDepartmentPrefix,
  getNextDepartmentEmployeeCode,
  normalizeDepartmentCode,
} from '@config/factoryConfig';
import Modal from '@components/feedback/Modal';
import ConfirmDialog from '@components/feedback/ConfirmDialog';
import Badge from '@components/common/Badge';
import Avatar from '@components/common/Avatar';
import Card from '@components/common/Card';
import TablePagination from '@components/tables/TablePagination';
import {
  Search,
  UserPlus,
  Edit2,
  Trash2,
  Building2,
  Filter,
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';
import { formatINR } from '@utils/formatCurrency';
import './EmployeeListPage.css';

function getEmployeeName(employee) {
  return String(
    employee.name
      || [employee.firstName || employee.first_name, employee.lastName || employee.last_name]
        .filter(Boolean)
        .join(' ')
      || ''
  ).trim();
}

export default function EmployeeListPage() {
  const { role: currentRole } = useAuth();
  const { notify } = useNotification();
  const { employees, addEmployee, updateEmployee, deleteEmployee, departments, shifts } = useAttendanceSystem();

  // Search and filters
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [salaryTypeFilter, setSalaryTypeFilter] = useState('');

  // Pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  // Form State for Add Employee
  const nextCodeNum = 100 + employees.length + 1;
  const initialForm = {
    employee_code: `EMP-0${nextCodeNum}`,
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    role: 'EMPLOYEE',
    department_code: departments[0]?.department_code || 'FA001',
    shift_id: shifts[0]?.id || shifts[0]?.shift_code || '1b5ed5c4-ed51-4dcf-9107-96ae577c61d3',
    salary_type: 'Hourly',
    base_salary: '',
    status: 'ACTIVE',
  };

  const [form, setForm] = useState(initialForm);
  const [formErrors, setFormErrors] = useState({});

  // Filtered employees list
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      if (!emp) return false;
      const q = search.toLowerCase();
      const matchesSearch =
        getEmployeeName(emp).toLowerCase().includes(q) ||
        String(emp.employee_code || '').toLowerCase().includes(q) ||
        String(emp.email || '').toLowerCase().includes(q) ||
        String(emp.role || '').toLowerCase().includes(q);

      const matchesDept = deptFilter
        ? normalizeDepartmentCode(emp.department_code) === deptFilter
        : true;
      const matchesSalaryType = salaryTypeFilter
        ? String(emp.salary_type).toUpperCase() === salaryTypeFilter.toUpperCase()
        : true;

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
    if (!editingEmployee) {
      if (!form.password || !form.password.trim()) {
        errs.password = 'Initial password is required';
      } else if (form.password.length < 12) {
        errs.password = 'Password must be at least 12 characters long';
      }
    }
    if (!form.base_salary || form.base_salary <= 0) errs.base_salary = 'Enter a valid positive salary';
    return errs;
  };

  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    const errs = validateForm();
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    const fullName = `${form.firstName.trim()} ${form.lastName.trim()}`;
    const newRecord = {
      id: editingEmployee?.id || form.employee_code.trim().toUpperCase(),
      employee_code: form.employee_code.trim().toUpperCase(),
      name: fullName,
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim() || '+1 555-0100',
      department_code: form.department_code,
      departmentCode: form.department_code,
      shift_id: form.shift_id,
      shiftId: form.shift_id,
      role: form.role || 'EMPLOYEE',
      salary_type: (form.salary_type || 'Hourly').toUpperCase(),
      base_salary: Number(form.base_salary),
      status: form.status || 'ACTIVE',
      ...(editingEmployee ? {} : { password: form.password.trim() }),
    };

    try {
      if (editingEmployee) {
        await updateEmployee(editingEmployee.id, newRecord);
        notify.success(`Employee ${newRecord.employee_code} updated successfully.`);
      } else {
        await addEmployee(newRecord);
        notify.success(`Employee ${newRecord.employee_code} (${newRecord.name}) added successfully!`);
      }
      setIsModalOpen(false);
      setEditingEmployee(null);
      setForm(initialForm);
      setFormErrors({});
      setShowPassword(false);
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to save employee to database');
    }
  };

  const openEditEmployee = (employee) => {
    const [firstName = '', ...lastParts] = String(employee.name || '').split(' ');
    const employeeDepartment = String(employee.department_code || employee.departmentCode || '');
    const matchingDepartment = departments.find((department) =>
      department.department_code === employeeDepartment
      || department.name?.toLowerCase() === employeeDepartment.toLowerCase()
    );
    setEditingEmployee(employee);
    setForm({
      ...initialForm,
      employee_code: employee.employee_code || employee.employeeCode || employee.id || '',
      firstName,
      lastName: lastParts.join(' '),
      email: employee.email || '',
      phone: employee.phone || '',
      password: '',
      role: employee.role || 'EMPLOYEE',
      department_code: matchingDepartment?.department_code || employeeDepartment || initialForm.department_code,
      shift_id: employee.shift_id,
      salary_type: String(employee.salary_type).toUpperCase() === 'HOURLY' ? 'Hourly' : 'Monthly',
      base_salary: Number(employee.base_salary) || 0,
      status: employee.status || 'ACTIVE',
    });
    setFormErrors({});
    setShowPassword(false);
    setIsModalOpen(true);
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
        <h1 className="page-title">Employee Master Registry</h1>

        <button
          className="btn btn--primary"
          onClick={() => {
            setEditingEmployee(null);
            setForm({
              ...initialForm,
              employee_code: `EMP-0${100 + employees.length + 1}`,
              password: '',
            });
            setShowPassword(false);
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
                  {getDepartmentPrefix(d.department_code)} ({d.name})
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
                        <Avatar name={getEmployeeName(emp) || emp.employee_code} size="sm" />
                        <div>
                          <p className="emp-cell__name">{getEmployeeName(emp) || 'Name unavailable'}</p>
                          <p className="emp-cell__role">{emp.role}</p>
                        </div>
                      </div>
                    </td>
                    <td className="dt__td">
                      <span className="emp-dept-text">{emp.department_code}</span>
                    </td>
                    <td className="dt__td">
                      <span className="emp-shift-text">{emp.shift_id}</span>
                    </td>
                    <td className="dt__td">
                      <span className="emp-comp-text">
                        {emp.salary_type}
                      </span>
                    </td>
                    <td className="dt__td font-mono" style={{ fontWeight: 600 }}>
                      {formatINR(emp.base_salary)} / {String(emp.salary_type).toUpperCase() === 'HOURLY' ? 'hr' : 'mo'}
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
                        className="btn btn--outline btn--sm emp-action-btn"
                        title="Edit Employee"
                        onClick={() => openEditEmployee(emp)}
                      >
                        <Edit2 size={14} /> Edit
                      </button>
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

      {/* ── Add/Edit Employee Modal ── */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingEmployee ? `Edit Employee: ${editingEmployee.name}` : 'Register New Factory Employee'}
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="register-employee-form"
              className="btn btn--primary"
            >
              {editingEmployee ? 'Save Changes' : <><UserPlus size={16} /> Register Employee</>}
            </button>
          </>
        }
      >
        <form
          id="register-employee-form"
          onSubmit={handleSaveEmployee}
          className="modal-emp-form"
          noValidate
        >
          <div className="emp-form-grid">
            {/* 1. Employee Code */}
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

            {/* 2. Department Code */}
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
                    {getDepartmentPrefix(d.department_code)} — {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label">
                Account Role <span className="text-rose">*</span>
              </label>
              <select
                name="role"
                className="form-input form-select"
                value={form.role}
                onChange={handleFormChange}
              >
                <option value="EMPLOYEE">Employee</option>
                <option value="SUPERVISOR">Supervisor</option>
                <option value={ROLES.HR_MANAGER}>HR Manager</option>
                {currentRole === ROLES.SUPER_ADMIN && (
                  <option value={ROLES.SUPER_ADMIN}>Super Admin</option>
                )}
              </select>
            </div>

            {/* 3. First Name */}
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

            {/* 4. Last Name */}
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

            {/* 5. Corporate Email */}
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

            {/* 6. Phone Number */}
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

            {/* Password Section: Initial password on creation only; locked on edit */}
            {!editingEmployee ? (
              <div className="emp-form-grid__full">
                <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Initial Account Password <span className="text-rose">*</span></span>
                  <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontWeight: 400 }}>
                    Admin sets once; only employee can change later
                  </span>
                </label>
                <div className="input-with-icon" style={{ position: 'relative' }}>
                  <Lock size={15} className="input-icon" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    className={`form-input has-icon ${formErrors.password ? 'form-input--error' : ''}`}
                    value={form.password}
                    onChange={handleFormChange}
                    placeholder="At least 12 characters"
                    minLength={12}
                    autoComplete="new-password"
                    style={{ paddingRight: '40px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--color-text-muted)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      padding: '4px',
                    }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {formErrors.password ? (
                  <span className="form-error">{formErrors.password}</span>
                ) : (
                  <span className="form-help-text" style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '4px', display: 'block' }}>
                    Use at least 12 characters. Only the employee can change this password after registration.
                  </span>
                )}
              </div>
            ) : (
              <div className="emp-form-grid__full" style={{
                background: 'rgba(99, 102, 241, 0.06)',
                border: '1px solid rgba(99, 102, 241, 0.2)',
                borderRadius: 'var(--radius-lg)',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px',
              }}>
                <Lock size={18} style={{ color: 'var(--color-primary)', marginTop: '2px', flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--color-text-primary)' }}>
                    Password Management Restriction
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '2px', lineHeight: 1.4 }}>
                    Passwords are encrypted and managed exclusively by the employee. As Super Admin, you set the initial password only during creation. Once registered, administrators cannot view or modify it; only the employee can update their password from their profile account.
                  </div>
                </div>
              </div>
            )}

            {/* 7. Assigned Shift ID */}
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
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.shift_code || s.name})
                  </option>
                ))}
              </select>
            </div>

            {/* 8. Salary Compensation Type */}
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
              <label className="form-label">Employment Status</label>
              <select
                name="status"
                className="form-input form-select"
                value={form.status}
                onChange={handleFormChange}
              >
                <option value="ACTIVE">Active</option>
                <option value="ON_LEAVE">On Leave</option>
                <option value="TERMINATED">Terminated</option>
              </select>
            </div>

            {/* 9. Base Salary (spans 2 columns on desktop for perfect balance) */}
            <div className="emp-form-grid__full">
              <label className="form-label">
                Base Salary (₹/{form.salary_type === 'Hourly' ? 'hour' : 'month'}) <span className="text-rose">*</span>
              </label>
              <div className="input-with-icon">
                <span className="input-icon" aria-hidden="true">₹</span>
                <input
                  type="number"
                  min="0.01"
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
