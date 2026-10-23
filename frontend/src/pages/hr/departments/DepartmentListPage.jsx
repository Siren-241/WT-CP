import { useState } from 'react';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import Card from '@components/common/Card';
import Badge from '@components/common/Badge';
import ConfirmDialog from '@components/feedback/ConfirmDialog';
import {
  Smartphone,
  Building2,
  Lock,
} from 'lucide-react';
import './DepartmentListPage.css';

export default function DepartmentListPage() {
  const { notify } = useNotification();
  const { departments, toggleDeptMobileAccess } = useAttendanceSystem();

  const [confirmTarget, setConfirmTarget] = useState(null); // { code, name, action: 'disable' | 'enable' }

  const handleRequestToggle = (code, name, isCurrentlyAllowed) => {
    setConfirmTarget({
      code,
      name,
      action: isCurrentlyAllowed ? 'disable' : 'enable',
    });
  };

  const handleConfirmToggle = () => {
    if (!confirmTarget) return;
    toggleDeptMobileAccess(confirmTarget.code);
    if (confirmTarget.action === 'disable') {
      notify.success('Mobile attendance disabled successfully.');
    } else {
      notify.success('Mobile attendance enabled successfully.');
    }
    setConfirmTarget(null);
  };

  return (
    <div className="dept-page animate-fade-in">
      <div className="dept-page__header">
        <div>
          <h1 className="page-title">Department & Mobile Access Config</h1>
          <p className="page-subtitle">
            Configure plant departments and toggle department-level mobile GPS authorization
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="badge badge--neutral" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px' }}>
            <Lock size={14} className="text-muted" /> Fixed 3 Departments (HR, IT, Factory)
          </span>
        </div>
      </div>

      {/* Info Callout explaining 3-department factory structure */}
      <div className="ot-info-callout" style={{ marginBottom: 'var(--space-6)', borderLeft: '4px solid var(--color-indigo-500)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Building2 size={16} className="text-indigo" />
          <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>
            Plant Organizational Structure
          </span>
        </div>
        <p style={{ marginTop: '4px', fontSize: '13px', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
          The factory uses exactly three departments: <strong>HR Department</strong>, <strong>IT Department</strong>, and <strong>Factory Department</strong>. All employee records, shift scheduling, reports, and attendance streams map directly to these three organizational units. Creating additional departments is restricted by plant policy.
        </p>
      </div>

      <Card padding="none">
        <div className="table-responsive">
          <table className="dt">
            <thead className="dt__head">
              <tr>
                <th className="dt__th">Department Code</th>
                <th className="dt__th">Department Name</th>
                <th className="dt__th">Workforce</th>
                <th className="dt__th">Mobile Attendance</th>
                <th className="dt__th" style={{ textAlign: 'right' }}>Authorization Toggle</th>
              </tr>
            </thead>
            <tbody>
              {departments.map((dept) => (
                <tr key={dept.id || dept.department_code} className="dt__row">
                  <td className="dt__td">
                    <code className="dept-code-pill font-mono font-bold text-indigo">
                      {dept.department_code}
                    </code>
                  </td>
                  <td className="dt__td">
                    <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>
                      {dept.name}
                    </span>
                    {dept.description && (
                      <span style={{ display: 'block', fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                        {dept.description}
                      </span>
                    )}
                  </td>
                  <td className="dt__td font-mono" style={{ fontWeight: 600 }}>
                    <Badge variant="neutral">{dept.employeeCount} workers</Badge>
                  </td>
                  <td className="dt__td">
                    {dept.allow_mobile_punch ? (
                      <span className="mobile-badge mobile-badge--allowed">
                        <Smartphone size={13} /> Mobile Enabled
                      </span>
                    ) : (
                      <span className="mobile-badge mobile-badge--enforced">
                        Punch-In Only
                      </span>
                    )}
                  </td>
                  <td className="dt__td" style={{ textAlign: 'right' }}>
                    <button
                      className={`btn btn--sm ${dept.allow_mobile_punch ? 'btn--secondary' : 'btn--primary'}`}
                      onClick={() => handleRequestToggle(dept.department_code, dept.name, dept.allow_mobile_punch)}
                      title={dept.allow_mobile_punch ? 'Disable Mobile Access for this Department' : 'Enable Mobile Access for this Department'}
                    >
                      {dept.allow_mobile_punch ? 'Disable Mobile' : 'Enable Mobile'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Confirmation Dialog for Mobile Attendance Toggle */}
      <ConfirmDialog
        isOpen={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmToggle}
        title={
          confirmTarget?.action === 'disable'
            ? 'Disable Mobile Attendance?'
            : 'Enable Mobile Attendance?'
        }
        message={
          confirmTarget?.action === 'disable'
            ? 'Are you sure you want to disable mobile attendance for this department? Employees in this department will no longer be able to use mobile-based attendance. They will need to use the available approved attendance method instead.'
            : 'Are you sure you want to enable mobile attendance for this department? Employees in this department will be authorized to clock in using mobile-based attendance within the approved geofence area.'
        }
        confirmLabel={
          confirmTarget?.action === 'disable' ? 'Disable Mobile' : 'Enable Mobile'
        }
        danger={confirmTarget?.action === 'disable'}
      />
    </div>
  );
}
