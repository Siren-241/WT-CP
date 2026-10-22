import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ROUTES } from '@router/routes';
import { useNotification } from '@context/NotificationContext';
import shiftService from '@api/shiftService';
import employeeService from '@api/employeeService';
import { parseApiError } from '@utils/errorHandler';
import Card from '@components/common/Card';
import Spinner from '@components/feedback/Spinner';
import Avatar from '@components/common/Avatar';
import FormActions from '@components/forms/FormActions';
import './ShiftAssignPage.css';

export default function ShiftAssignPage() {
  const { id }     = useParams();
  const navigate   = useNavigate();
  const { notify } = useNotification();

  const [shift, setShift]           = useState(null);
  const [employees, setEmployees]   = useState([]);
  const [selected, setSelected]     = useState(new Set());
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
        setEmployees(empData.data ?? []);
        setSelected(new Set(shiftData.assignedEmployeeIds ?? []));
      } catch (err) {
        notify.error(parseApiError(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  function toggleEmployee(empId) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(empId) ? next.delete(empId) : next.add(empId);
      return next;
    });
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await shiftService.assignShift(id, [...selected]);
      notify.success('Shift assignments saved!');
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
          <h1 className="page-title">Assign Shift</h1>
          <p className="page-subtitle">{shift?.name} · {selected.size} employee(s) selected</p>
        </div>
      </div>

      <form onSubmit={handleSave}>
        <Card padding={false}>
          <Card.Header><h3>Select Employees</h3></Card.Header>
          <Card.Body>
            <div className="shift-assign__list">
              {employees.map((emp) => (
                <label key={emp.id} className={`shift-assign__row ${selected.has(emp.id) ? 'shift-assign__row--selected' : ''}`}>
                  <input type="checkbox" className="shift-assign__checkbox"
                    checked={selected.has(emp.id)} onChange={() => toggleEmployee(emp.id)}
                    id={`assign-emp-${emp.id}`} />
                  <Avatar name={emp.name} size="sm" />
                  <div>
                    <p className="shift-assign__name">{emp.name}</p>
                    <p className="shift-assign__dept">{emp.department}</p>
                  </div>
                </label>
              ))}
            </div>
          </Card.Body>
        </Card>
        <FormActions isLoading={isSaving} submitLabel="Save Assignments"
          onCancel={() => navigate(ROUTES.HR.SHIFTS)} />
      </form>
    </div>
  );
}
