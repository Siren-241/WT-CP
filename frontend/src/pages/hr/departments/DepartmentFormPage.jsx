import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ROUTES } from '@router/routes';
import { useNotification } from '@context/NotificationContext';
import departmentService from '@api/departmentService';
import { parseApiError } from '@utils/errorHandler';
import FormInput from '@components/forms/FormInput';
import FormActions from '@components/forms/FormActions';
import Card from '@components/common/Card';
import Spinner from '@components/feedback/Spinner';

export default function DepartmentFormPage() {
  const { id }     = useParams();
  const isEdit     = !!id && id !== 'new';
  const navigate   = useNavigate();
  const { notify } = useNotification();

  const [form, setForm]     = useState({ name: '', manager: '', location: '' });
  const [errors, setErrors] = useState({});
  const [isLoading, setLoading]   = useState(false);
  const [isFetching, setFetching] = useState(isEdit);

  useEffect(() => {
    if (!isEdit) {
      notify.warning('Creating additional departments is restricted. The factory operates strictly on HR, IT, and Factory departments.');
      navigate(ROUTES.HR.DEPARTMENTS, { replace: true });
      return;
    }
    async function load() {
      try {
        const data = await departmentService.getDepartment(id);
        setForm(data);
      } catch (err) {
        notify.error(parseApiError(err));
        navigate(ROUTES.HR.DEPARTMENTS);
      } finally {
        setFetching(false);
      }
    }
    load();
  }, [id, isEdit]);

  function set(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.manager) { setErrors({ manager: 'Manager is required' }); return; }
    setLoading(true);
    try {
      await departmentService.updateDepartment(id, form);
      notify.success('Department details updated.');
      navigate(ROUTES.HR.DEPARTMENTS);
    } catch (err) {
      notify.error(parseApiError(err));
    } finally {
      setLoading(false);
    }
  }

  if (isFetching) return <div className="full-page-center"><Spinner size="lg" /></div>;

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <h1 className="page-title">Edit Department Details</h1>
        <p className="page-subtitle">Configure department management and floor location</p>
      </div>
      <Card padding={false}>
        <Card.Header><h3>{form.name}</h3></Card.Header>
        <Card.Body>
          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <FormInput id="dept-name" label="Department Name" value={form.name} disabled />
            <FormInput id="dept-head" label="Supervisor / Manager" placeholder="e.g. Sarah Miller" value={form.manager ?? ''} onChange={set('manager')} error={errors.manager} required />
            <FormInput id="dept-location" label="Plant Sector / Location" placeholder="e.g. Building 1 - Floor 2" value={form.location ?? ''} onChange={set('location')} />
            <FormActions isLoading={isLoading} submitLabel="Save Changes"
              onCancel={() => navigate(ROUTES.HR.DEPARTMENTS)} />
          </form>
        </Card.Body>
      </Card>
    </div>
  );
}
