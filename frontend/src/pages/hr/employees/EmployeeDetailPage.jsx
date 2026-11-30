import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { buildPath, ROUTES } from '@router/routes';
import { usePermission } from '@hooks/usePermission';
import { useNotification } from '@context/NotificationContext';
import employeeService from '@api/employeeService';
import { parseApiError } from '@utils/errorHandler';
import { formatDate } from '@utils/formatDate';
import { formatINR } from '@utils/formatCurrency';
import Avatar from '@components/common/Avatar';
import Badge from '@components/common/Badge';
import Card from '@components/common/Card';
import Spinner from '@components/feedback/Spinner';
import './EmployeeDetailPage.css';

export default function EmployeeDetailPage() {
  const { id }     = useParams();
  const navigate   = useNavigate();
  const can        = usePermission();
  const { notify } = useNotification();

  const [employee, setEmployee] = useState(null);
  const [isLoading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const data = await employeeService.getEmployee(id);
        setEmployee(data);
      } catch (err) {
        notify.error(parseApiError(err));
        navigate(ROUTES.HR.EMPLOYEES);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  if (isLoading) return <div className="full-page-center"><Spinner size="lg" /></div>;
  if (!employee) return null;

  return (
    <div className="emp-detail animate-fade-in">
      <div className="page-header">
        <div className="emp-detail__breadcrumb">
          <Link to={ROUTES.HR.EMPLOYEES} className="breadcrumb-link">← Employees</Link>
          <span className="breadcrumb-sep">/</span>
          <span>{employee.name}</span>
        </div>
        {can('edit', 'employees') && (
          <Link to={buildPath(ROUTES.HR.EMPLOYEE_EDIT, { id })} className="btn btn--primary">
            Edit Employee
          </Link>
        )}
      </div>

      <div className="emp-detail__layout">
        {/* Left — profile card */}
        <Card className="emp-detail__profile">
          <div className="emp-detail__avatar-wrap">
            <Avatar name={employee.name} size="lg" />
          </div>
          <h2 className="emp-detail__name">{employee.name}</h2>
          <p className="emp-detail__role">{employee.role}</p>
          <Badge status={employee.status?.toLowerCase()}>{employee.status}</Badge>
        </Card>

        {/* Right — details */}
        <Card className="emp-detail__info" padding={false}>
          <Card.Header>
            <h3>Employee Information</h3>
          </Card.Header>
          <Card.Body>
            <div className="info-grid">
              <InfoRow label="Email"      value={employee.email} />
              <InfoRow label="Phone"      value={employee.phone} />
              <InfoRow label="Department" value={employee.department} />
              <InfoRow label="Join Date"  value={formatDate(employee.joinDate)} />
              <InfoRow label="Employee ID" value={employee.employeeId} />
              <InfoRow
                label="Base Salary"
                value={`${formatINR(employee.base_salary ?? employee.baseSalary)} / ${String(employee.salary_type ?? employee.salaryType).toUpperCase() === 'HOURLY' ? 'hour' : 'month'}`}
              />
            </div>
          </Card.Body>
        </Card>
      </div>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="info-row">
      <dt className="info-row__label">{label}</dt>
      <dd className="info-row__value">{value ?? '—'}</dd>
    </div>
  );
}
