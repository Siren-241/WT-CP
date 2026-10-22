import { useState } from 'react';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import Card from '@components/common/Card';
import Modal from '@components/feedback/Modal';
import Badge from '@components/common/Badge';
import {
  Clock,
  Plus,
  Coffee,
  Users,
  Zap,
} from 'lucide-react';
import './ShiftListPage.css';

export default function ShiftListPage() {
  const { notify } = useNotification();
  const { shifts, addShift } = useAttendanceSystem();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({
    shift_code: '',
    name: '',
    startTime: '06:00',
    endTime: '14:30',
    breakDurationMins: 45,
    overtimeBufferMins: 15,
    maxOtHours: 4,
    activeWorkers: 50,
  });
  const [errors, setErrors] = useState({});

  const handleCreate = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.shift_code.trim()) errs.shift_code = 'Shift Code is required';
    if (!form.name.trim()) errs.name = 'Shift Name is required';
    if (!form.startTime) errs.startTime = 'Start time required';
    if (!form.endTime) errs.endTime = 'End time required';

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    const newShift = {
      id: `sh-${Date.now()}`,
      shift_code: form.shift_code.trim().toUpperCase(),
      name: form.name.trim(),
      startTime: form.startTime,
      endTime: form.endTime,
      breakDurationMins: Number(form.breakDurationMins) || 45,
      overtimeBufferMins: Number(form.overtimeBufferMins) || 15,
      maxOtHours: Number(form.maxOtHours) || 4,
      activeWorkers: Number(form.activeWorkers) || 0,
      status: 'ACTIVE',
    };

    addShift(newShift);
    notify.success(`Shift ${newShift.shift_code} configured with ${newShift.overtimeBufferMins}m OT buffer`);
    setIsModalOpen(false);
    setForm({
      shift_code: '',
      name: '',
      startTime: '06:00',
      endTime: '14:30',
      breakDurationMins: 45,
      overtimeBufferMins: 15,
      maxOtHours: 4,
      activeWorkers: 50,
    });
    setErrors({});
  };

  return (
    <div className="shift-page animate-fade-in">
      <div className="shift-page__header">
        <div>
          <h1 className="page-title">Shift Configuration & Overtime Rules</h1>
          <p className="page-subtitle">
            Define plant shifts, break durations, and automated overtime buffer thresholds for payroll calculation
          </p>
        </div>

        <button className="btn btn--primary" onClick={() => setIsModalOpen(true)}>
          <Plus size={16} /> New Shift Rule
        </button>
      </div>

      {/* Info Callout */}
      <div className="ot-info-callout">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Zap size={16} className="text-amber" />
          <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>
            Auto-Overtime Buffer Calculation Engine
          </span>
        </div>
        <p>
          Worker clock-outs occurring within the <strong>Overtime Grace Buffer</strong> (e.g. 15 mins) are logged as regular shift completion. Punches past the buffer threshold trigger automated overtime calculation at the 1.5x payroll multiplier up to the configured limit.
        </p>
      </div>

      <Card padding="none">
        <div className="table-responsive">
          <table className="dt">
            <thead className="dt__head">
              <tr>
                <th className="dt__th">Shift Code</th>
                <th className="dt__th">Shift Name</th>
                <th className="dt__th">Working Hours</th>
                <th className="dt__th">Break Duration</th>
                <th className="dt__th">OT Buffer Rule</th>
                <th className="dt__th">Max OT Cap</th>
                <th className="dt__th">Active Workforce</th>
                <th className="dt__th" style={{ textAlign: 'right' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {shifts.map((shift) => (
                <tr key={shift.id || shift.shift_code} className="dt__row">
                  <td className="dt__td">
                    <code className="shift-code-pill font-mono font-bold text-indigo">
                      {shift.shift_code}
                    </code>
                  </td>
                  <td className="dt__td font-bold" style={{ color: 'var(--color-text-primary)' }}>
                    {shift.name}
                  </td>
                  <td className="dt__td font-mono">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Clock size={14} className="text-muted" />
                      <span>{shift.startTime} – {shift.endTime}</span>
                    </div>
                  </td>
                  <td className="dt__td">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '13px' }}>
                      <Coffee size={14} className="text-amber" />
                      <span>{shift.breakDurationMins} mins</span>
                    </div>
                  </td>
                  <td className="dt__td">
                    <span className="ot-buffer-pill">
                      <Zap size={12} /> Grace: +{shift.overtimeBufferMins}m
                    </span>
                  </td>
                  <td className="dt__td font-mono" style={{ fontSize: '13px' }}>
                    {shift.maxOtHours} hrs / day
                  </td>
                  <td className="dt__td">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Users size={14} className="text-indigo" />
                      <span className="font-mono font-bold">{shift.activeWorkers} workers</span>
                    </div>
                  </td>
                  <td className="dt__td" style={{ textAlign: 'right' }}>
                    <Badge variant="success">ACTIVE</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add Shift Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Configure New Factory Shift & OT Rules"
      >
        <form onSubmit={handleCreate} className="modal-emp-form">
          <div className="form-row-2">
            <div>
              <label className="form-label">
                Shift Code <span className="text-rose">*</span>
              </label>
              <input
                type="text"
                className={`form-input font-mono ${errors.shift_code ? 'form-input--error' : ''}`}
                placeholder="e.g. SH-04-RELIEF"
                value={form.shift_code}
                onChange={(e) => setForm((p) => ({ ...p, shift_code: e.target.value }))}
              />
              {errors.shift_code && <span className="form-error">{errors.shift_code}</span>}
            </div>

            <div>
              <label className="form-label">
                Shift Name <span className="text-rose">*</span>
              </label>
              <input
                type="text"
                className={`form-input ${errors.name ? 'form-input--error' : ''}`}
                placeholder="e.g. Weekend Relief Shift"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              />
              {errors.name && <span className="form-error">{errors.name}</span>}
            </div>
          </div>

          <div className="form-row-2">
            <div>
              <label className="form-label">
                Shift Start Time <span className="text-rose">*</span>
              </label>
              <input
                type="time"
                className="form-input font-mono"
                value={form.startTime}
                onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))}
              />
            </div>

            <div>
              <label className="form-label">
                Shift End Time <span className="text-rose">*</span>
              </label>
              <input
                type="time"
                className="form-input font-mono"
                value={form.endTime}
                onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))}
              />
            </div>
          </div>

          <div className="form-row-2">
            <div>
              <label className="form-label">Break Duration (Minutes)</label>
              <input
                type="number"
                className="form-input font-mono"
                value={form.breakDurationMins}
                onChange={(e) => setForm((p) => ({ ...p, breakDurationMins: e.target.value }))}
              />
            </div>

            <div>
              <label className="form-label">
                Overtime Grace Buffer (Mins) <span className="text-rose">*</span>
              </label>
              <input
                type="number"
                className="form-input font-mono"
                value={form.overtimeBufferMins}
                onChange={(e) => setForm((p) => ({ ...p, overtimeBufferMins: e.target.value }))}
              />
              <small style={{ color: 'var(--color-text-muted)', fontSize: '11px', marginTop: '2px', display: 'block' }}>
                Minutes past end time before OT calculation begins.
              </small>
            </div>
          </div>

          <div className="form-row-2">
            <div>
              <label className="form-label">Daily Overtime Cap (Hours)</label>
              <input
                type="number"
                step="0.5"
                className="form-input font-mono"
                value={form.maxOtHours}
                onChange={(e) => setForm((p) => ({ ...p, maxOtHours: e.target.value }))}
              />
            </div>

            <div>
              <label className="form-label">Expected Workforce Capacity</label>
              <input
                type="number"
                className="form-input font-mono"
                value={form.activeWorkers}
                onChange={(e) => setForm((p) => ({ ...p, activeWorkers: e.target.value }))}
              />
            </div>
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
              <Plus size={16} /> Save Shift Configuration
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
