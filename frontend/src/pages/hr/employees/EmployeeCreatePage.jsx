import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@router/routes';
import { useNotification } from '@context/NotificationContext';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import employeeService from '@api/employeeService';
import { parseApiError } from '@utils/errorHandler';
import FormInput from '@components/forms/FormInput';
import FormSelect from '@components/forms/FormSelect';
import FormActions from '@components/forms/FormActions';
import Card from '@components/common/Card';
import './EmployeeFormPage.css';

const INITIAL = {
  employeeCode: '',
  name: '',
  email: '',
  phone: '',
  departmentCode: '',
  shiftId: '',
  role: 'EMPLOYEE',
  baseSalary: '',
  salaryType: 'MONTHLY',
  password: '',
};

export default function EmployeeCreatePage() {
  const navigate    = useNavigate();
  const { notify }  = useNotification();
  const { departments, shifts } = useAttendanceSystem();
  const [form, setForm]     = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [isLoading, setLoading] = useState(false);

  function set(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  function validate() {
    const errs = {};
    const nameParts = form.name.trim().split(/\s+/);
    if (!form.employeeCode.trim()) errs.employeeCode = 'Employee code is required';
    if (nameParts.length < 2 || !nameParts[0] || !nameParts[1]) {
      errs.name = 'Enter first and last name';
    }
    if (!form.email.trim()) errs.email = 'Email is required';
    if (!form.departmentCode) errs.departmentCode = 'Department is required';
    if (!form.shiftId) errs.shiftId = 'Shift is required';
    if (form.password.length < 12) errs.password = 'Password must be at least 12 characters';
    if (!Number.isFinite(Number(form.baseSalary)) || Number(form.baseSalary) <= 0) {
      errs.baseSalary = 'Enter a valid positive salary in rupees';
    }
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setLoading(true);
    try {
      const [firstName, ...lastNameParts] = form.name.trim().split(/\s+/);
      await employeeService.createEmployee({
        employeeCode: form.employeeCode.trim(),
        firstName,
        lastName: lastNameParts.join(' '),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        departmentCode: form.departmentCode,
        shiftId: form.shiftId,
        role: form.role,
        baseSalary: Number(form.baseSalary),
        salaryType: form.salaryType,
        password: form.password,
      });
      notify.success('Employee added successfully!');
      navigate(ROUTES.HR.EMPLOYEES);
    } catch (err) {
      notify.error(parseApiError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="emp-form animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Add Employee</h1>
          <p className="page-subtitle">Fill in the details to onboard a new employee.</p>
        </div>
      </div>

      <Card padding={false}>
        <Card.Header><h3>Employee Details</h3></Card.Header>
        <Card.Body>
          <form onSubmit={handleSubmit} noValidate>
            <div className="emp-form__grid">
              <FormInput id="emp-code" label="Employee Code" placeholder="EMP-0001" value={form.employeeCode} onChange={set('employeeCode')} error={errors.employeeCode} required />
              <FormInput id="emp-name"  label="Full Name"  placeholder="Jane Doe" value={form.name}  onChange={set('name')}  error={errors.name}  required />
              <FormInput id="emp-email" label="Email"      type="email" placeholder="jane@company.com" value={form.email} onChange={set('email')} error={errors.email} required />
              <FormInput id="emp-phone" label="Phone"      type="tel" placeholder="+1 555 000 0000" value={form.phone} onChange={set('phone')} />
              <FormSelect id="emp-role" label="Role" value={form.role} onChange={set('role')} options={[
                { value: 'EMPLOYEE', label: 'Employee' },
                { value: 'SUPERVISOR', label: 'Supervisor' },
                { value: 'HR_MANAGER', label: 'HR Manager' },
              ]} />
              <FormSelect id="emp-dept" label="Department" options={departments.map((department) => ({
                value: department.department_code,
                label: `${department.name} (${department.department_code})`,
              }))} placeholder="Select department" value={form.departmentCode} onChange={set('departmentCode')} error={errors.departmentCode} required />
              <FormSelect id="emp-shift" label="Shift" options={shifts.map((shift) => ({
                value: shift.id,
                label: `${shift.name} (${shift.startTime} - ${shift.endTime})`,
              }))} placeholder="Select shift" value={form.shiftId} onChange={set('shiftId')} error={errors.shiftId} required />
              <FormInput id="emp-salary" label={`Base Salary (₹/${form.salaryType === 'HOURLY' ? 'hour' : 'month'})`} type="number" min="0.01" step="0.01" helper="Enter the amount directly in Indian rupees." value={form.baseSalary} onChange={set('baseSalary')} error={errors.baseSalary} required />
              <FormSelect id="emp-salary-type" label="Salary Type" value={form.salaryType} onChange={set('salaryType')} options={[
                { value: 'MONTHLY', label: 'Monthly' },
                { value: 'HOURLY', label: 'Hourly' },
              ]} />
              <FormInput id="emp-password" label="Initial Password" type="password" autoComplete="new-password" helper="Use at least 12 characters." value={form.password} onChange={set('password')} error={errors.password} required />
            </div>
            <FormActions isLoading={isLoading} submitLabel="Add Employee" onCancel={() => navigate(ROUTES.HR.EMPLOYEES)} />
          </form>
        </Card.Body>
      </Card>
    </div>
  );
}
