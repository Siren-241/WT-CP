import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ROUTES } from '@router/routes';
import { useNotification } from '@context/NotificationContext';
import departmentService from '@api/departmentService';
import { parseApiError } from '@utils/errorHandler';
import FormInput from '@components/forms/FormInput';
import FormSelect from '@components/forms/FormSelect';
import FormActions from '@components/forms/FormActions';
import Card from '@components/common/Card';
import Spinner from '@components/feedback/Spinner';

const STATUS_OPTIONS = [
  { value: 'active',   label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

export default function DepartmentFormPage() {
  const { id }     = useParams();  // undefined = create mode
  const isEdit     = !!id && id !== 'new';
  const navigate   = useNavigate();
  const { notify } = useNotification();

  const [form, setForm]     = useState({ name: '', head: '', status: 'active' });
  const [errors, setErrors] = useState({});
  const [isLoading, setLoading]   = useState(false);
  const [isFetching, setFetching] = useState(isEdit);

  useEffect(() => {
    if (!isEdit) return;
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
  }, [id]);

  function set(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name) { setErrors({ name: 'Name is required' }); return; }
    setLoading(true);
    try {
      if (isEdit) {
        await departmentService.updateDepartment(id, form);
        notify.success('Department updated.');
      } else {
        await departmentService.createDepartment(form);
        notify.success('Department created.');
      }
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
        <h1 className="page-title">{isEdit ? 'Edit Department' : 'Add Department'}</h1>
      </div>
      <Card padding={false}>
        <Card.Header><h3>Department Details</h3></Card.Header>
        <Card.Body>
          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <FormInput id="dept-name" label="Department Name" placeholder="Engineering" value={form.name} onChange={set('name')} error={errors.name} required />
            <FormInput id="dept-head" label="Department Head"  placeholder="Jane Doe" value={form.head ?? ''} onChange={set('head')} />
            <FormSelect id="dept-status" label="Status" options={STATUS_OPTIONS} value={form.status} onChange={set('status')} />
            <FormActions isLoading={isLoading} submitLabel={isEdit ? 'Save Changes' : 'Create Department'}
              onCancel={() => navigate(ROUTES.HR.DEPARTMENTS)} />
          </form>
        </Card.Body>
      </Card>
    </div>
  );
}
