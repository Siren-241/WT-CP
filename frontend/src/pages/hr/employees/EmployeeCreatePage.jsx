import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@router/routes';
import { useNotification } from '@context/NotificationContext';
import employeeService from '@api/employeeService';
import { parseApiError } from '@utils/errorHandler';
import FormInput from '@components/forms/FormInput';
import FormSelect from '@components/forms/FormSelect';
import FormActions from '@components/forms/FormActions';
import Card from '@components/common/Card';
import './EmployeeFormPage.css';

const DEPT_OPTIONS = [
  { value: 'engineering', label: 'Engineering' },
  { value: 'hr',          label: 'Human Resources' },
  { value: 'sales',       label: 'Sales' },
  { value: 'finance',     label: 'Finance' },
  { value: 'marketing',   label: 'Marketing' },
];

const STATUS_OPTIONS = [
  { value: 'active',   label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'pending',  label: 'Pending' },
];

const INITIAL = { name: '', email: '', phone: '', department: '', role: '', status: 'active', joinDate: '' };

export default function EmployeeCreatePage() {
  const navigate    = useNavigate();
  const { notify }  = useNotification();
  const [form, setForm]     = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [isLoading, setLoading] = useState(false);

  function set(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  function validate() {
    const errs = {};
    if (!form.name)       errs.name       = 'Name is required';
    if (!form.email)      errs.email      = 'Email is required';
    if (!form.department) errs.department = 'Department is required';
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setLoading(true);
    try {
      await employeeService.createEmployee(form);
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
              <FormInput id="emp-name"  label="Full Name"  placeholder="Jane Doe" value={form.name}  onChange={set('name')}  error={errors.name}  required />
              <FormInput id="emp-email" label="Email"      type="email" placeholder="jane@company.com" value={form.email} onChange={set('email')} error={errors.email} required />
              <FormInput id="emp-phone" label="Phone"      type="tel" placeholder="+1 555 000 0000" value={form.phone} onChange={set('phone')} />
              <FormInput id="emp-role"  label="Job Title"  placeholder="Software Engineer" value={form.role}  onChange={set('role')} />
              <FormSelect id="emp-dept" label="Department" options={DEPT_OPTIONS} placeholder="Select department" value={form.department} onChange={set('department')} error={errors.department} required />
              <FormSelect id="emp-status" label="Status"   options={STATUS_OPTIONS} value={form.status} onChange={set('status')} />
              <FormInput id="emp-join"  label="Join Date"  type="date" value={form.joinDate} onChange={set('joinDate')} />
            </div>
            <FormActions isLoading={isLoading} submitLabel="Add Employee" onCancel={() => navigate(ROUTES.HR.EMPLOYEES)} />
          </form>
        </Card.Body>
      </Card>
    </div>
  );
}
