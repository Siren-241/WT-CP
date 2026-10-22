import { useState } from 'react';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import Card from '@components/common/Card';
import Modal from '@components/feedback/Modal';
import {
  Plus,
  Smartphone,
  ShieldCheck,
  MapPin,
  UserCheck,
} from 'lucide-react';
import './DepartmentListPage.css';

export default function DepartmentListPage() {
  const { notify } = useNotification();
  const { departments, toggleDeptMobileAccess, addDepartment } = useAttendanceSystem();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({
    department_code: '',
    name: '',
    manager: '',
    location: '',
    allow_mobile_punch: false,
  });
  const [errors, setErrors] = useState({});

  const handleToggle = (code, current) => {
    toggleDeptMobileAccess(code);
    notify.info(
      `Mobile Punch for ${code} is now ${!current ? 'ENABLED' : 'DISABLED (Hardware RFID only)'}`
    );
  };

  const handleCreate = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.department_code.trim()) errs.department_code = 'Department Code is required';
    if (!form.name.trim()) errs.name = 'Department Name is required';
    if (!form.manager.trim()) errs.manager = 'Supervisor/Manager is required';

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    const newDept = {
      id: `dept-${Date.now()}`,
      department_code: form.department_code.trim().toUpperCase(),
      name: form.name.trim(),
      manager: form.manager.trim(),
      location: form.location.trim() || 'Main Plant Floor',
      employeeCount: 0,
      allow_mobile_punch: form.allow_mobile_punch,
    };

    addDepartment(newDept);
    notify.success(`Department ${newDept.department_code} created successfully!`);
    setIsModalOpen(false);
    setForm({
      department_code: '',
      name: '',
      manager: '',
      location: '',
      allow_mobile_punch: false,
    });
    setErrors({});
  };

  return (
    <div className="dept-page animate-fade-in">
      <div className="dept-page__header">
        <div>
          <h1 className="page-title">Department & Mobile Access Config</h1>
          <p className="page-subtitle">
            Configure plant departments, manage zone assignments, and toggle department-level mobile GPS authorization
          </p>
        </div>

        <button className="btn btn--primary" onClick={() => setIsModalOpen(true)}>
          <Plus size={16} /> New Department
        </button>
      </div>

      <Card padding="none">
        <div className="table-responsive">
          <table className="dt">
            <thead className="dt__head">
              <tr>
                <th className="dt__th">Department Code</th>
                <th className="dt__th">Department Name</th>
                <th className="dt__th">Floor Location</th>
                <th className="dt__th">Supervisor</th>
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
                  </td>
                  <td className="dt__td">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                      <MapPin size={14} className="text-muted" />
                      <span>{dept.location || 'Plant Sector'}</span>
                    </div>
                  </td>
                  <td className="dt__td">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <UserCheck size={14} className="text-indigo" />
                      <span style={{ fontSize: '13px', fontWeight: 500 }}>{dept.manager}</span>
                    </div>
                  </td>
                  <td className="dt__td font-mono" style={{ fontWeight: 600 }}>
                    {dept.employeeCount} workers
                  </td>
                  <td className="dt__td">
                    {dept.allow_mobile_punch ? (
                      <span className="mobile-badge mobile-badge--allowed">
                        <Smartphone size={13} /> Mobile & Hardware
                      </span>
                    ) : (
                      <span className="mobile-badge mobile-badge--enforced">
                        <ShieldCheck size={13} /> Hardware RFID Only
                      </span>
                    )}
                  </td>
                  <td className="dt__td" style={{ textAlign: 'right' }}>
                    <button
                      className={`btn btn--sm ${dept.allow_mobile_punch ? 'btn--secondary' : 'btn--outline'}`}
                      onClick={() => handleToggle(dept.department_code, dept.allow_mobile_punch)}
                      title="Toggle Mobile Access for this Department"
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

      {/* Add Department Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create New Plant Department"
      >
        <form onSubmit={handleCreate} className="modal-emp-form">
          <div className="form-row-2">
            <div>
              <label className="form-label">
                Department Code <span className="text-rose">*</span>
              </label>
              <input
                type="text"
                className={`form-input font-mono ${errors.department_code ? 'form-input--error' : ''}`}
                placeholder="e.g. PACKAGING-01"
                value={form.department_code}
                onChange={(e) => setForm((p) => ({ ...p, department_code: e.target.value }))}
              />
              {errors.department_code && <span className="form-error">{errors.department_code}</span>}
            </div>

            <div>
              <label className="form-label">
                Department Name <span className="text-rose">*</span>
              </label>
              <input
                type="text"
                className={`form-input ${errors.name ? 'form-input--error' : ''}`}
                placeholder="e.g. Automated Packaging Bay"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              />
              {errors.name && <span className="form-error">{errors.name}</span>}
            </div>
          </div>

          <div className="form-row-2">
            <div>
              <label className="form-label">
                Plant Location / Sector <span className="text-rose">*</span>
              </label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Building 2 - Wing C"
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              />
            </div>

            <div>
              <label className="form-label">
                Supervisor / Lead Manager <span className="text-rose">*</span>
              </label>
              <input
                type="text"
                className={`form-input ${errors.manager ? 'form-input--error' : ''}`}
                placeholder="e.g. Robert Hansen"
                value={form.manager}
                onChange={(e) => setForm((p) => ({ ...p, manager: e.target.value }))}
              />
              {errors.manager && <span className="form-error">{errors.manager}</span>}
            </div>
          </div>

          <div className="toggle-box">
            <div className="toggle-box__info">
              <span className="toggle-box__title">Allow Mobile GPS Punches</span>
              <span className="toggle-box__desc">
                If enabled, workers in this department may clock in using the mobile app within the factory geofence radius.
              </span>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={form.allow_mobile_punch}
                onChange={(e) => setForm((p) => ({ ...p, allow_mobile_punch: e.target.checked }))}
              />
              <span className="slider" />
            </label>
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
              <Plus size={16} /> Save Department
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
