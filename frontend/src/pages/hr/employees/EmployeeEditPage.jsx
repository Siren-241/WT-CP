import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ROUTES, buildPath } from '@router/routes';
import { useNotification } from '@context/NotificationContext';
import employeeService from '@api/employeeService';
import { parseApiError } from '@utils/errorHandler';
import FormInput from '@components/forms/FormInput';
import FormSelect from '@components/forms/FormSelect';
import FormActions from '@components/forms/FormActions';
import Card from '@components/common/Card';
import Spinner from '@components/feedback/Spinner';
import './EmployeeFormPage.css';

const DEPT_OPTIONS = [
  { value: 'HR Department',      label: 'HR Department' },
  { value: 'IT Department',      label: 'IT Department' },
  { value: 'Factory Department', label: 'Factory Department' },
];
const STATUS_OPTIONS = [
  { value: 'active',   label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'pending',  label: 'Pending' },
];

export default function EmployeeEditPage() {
  const { id }     = useParams();
  const navigate   = useNavigate();
  const { notify } = useNotification();

  const [form, setForm]     = useState(null);
  const [errors, setErrors] = useState({});
  const [isLoading, setLoading]     = useState(false);
  const [isFetching, setFetching]   = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const data = await employeeService.getEmployee(id);
        setForm(data);
      } catch (err) {
        notify.error(parseApiError(err));
        navigate(ROUTES.HR.EMPLOYEES);
      } finally {
        setFetching(false);
      }
    }
    load();
  }, [id]);

  function set(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name || !form.email) {
      setErrors({ name: !form.name ? 'Required' : '', email: !form.email ? 'Required' : '' });
      return;
    }
    setLoading(true);
    try {
      const safePayload = { ...form };
      delete safePayload.role;
      await employeeService.updateEmployee(id, safePayload);
      notify.success('Employee updated successfully!');
      navigate(buildPath(ROUTES.HR.EMPLOYEE_DETAIL, { id }));
    } catch (err) {
      notify.error(parseApiError(err));
    } finally {
      setLoading(false);
    }
  }

  if (isFetching) return <div className="full-page-center"><Spinner size="lg" /></div>;

  return (
    <div className="emp-form animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Edit Employee</h1>
          <p className="page-subtitle">Update details for {form?.name}.</p>
        </div>
      </div>
      <Card padding={false}>
        <Card.Header><h3>Employee Details</h3></Card.Header>
        <Card.Body>
          <form onSubmit={handleSubmit} noValidate>
            <div className="emp-form__grid">
              <FormInput id="emp-name"   label="Full Name"   value={form.name}       onChange={set('name')}       error={errors.name}  required />
              <FormInput id="emp-email"  label="Email"        type="email" value={form.email}  onChange={set('email')}      error={errors.email} required />
              <FormInput id="emp-phone"  label="Phone"        type="tel"   value={form.phone ?? ''}  onChange={set('phone')} />
              <FormInput id="emp-role"   label="Account Role" value={form.role ?? 'EMPLOYEE'} disabled />
              <FormSelect id="emp-dept"  label="Department"   options={DEPT_OPTIONS}   value={form.department ?? ''} onChange={set('department')} />
              <FormSelect id="emp-status" label="Status"      options={STATUS_OPTIONS} value={form.status ?? 'active'} onChange={set('status')} />
            </div>
            <FormActions isLoading={isLoading} submitLabel="Save Changes"
              onCancel={() => navigate(buildPath(ROUTES.HR.EMPLOYEE_DETAIL, { id }))} />
          </form>
        </Card.Body>
      </Card>
    </div>
  );
}
