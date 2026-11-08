import { useEffect, useMemo, useState } from 'react';
import Card from '@components/common/Card';
import FormInput from '@components/forms/FormInput';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import Spinner from '@components/feedback/Spinner';
import {
  ShieldAlert,
  Smartphone,
  MapPin,
  Save,
  AlertTriangle,
  Plus,
  Pencil,
  Power,
  Trash2,
  History,
} from 'lucide-react';
import ConfirmDialog from '@components/feedback/ConfirmDialog';
import Modal from '@components/feedback/Modal';
import Badge from '@components/common/Badge';
import { getGraceSettings, saveGraceSettings, listGraceAuthorizations, saveGraceAuthorization, setGraceAuthorizationState, revokeGraceAuthorization, getGraceAuditLog } from '@api/geofenceGraceService';
import './SystemSettingsPage.css';

export default function SystemSettingsPage() {
  const MIN_GEOFENCE_RADIUS = 50;
  const MAX_GEOFENCE_RADIUS = 1000;
  const { notify } = useNotification();
  const {
    mobileKillswitchActive,
    toggleMobileKillswitch,
    geofenceRadius,
    setGeofenceRadius,
    employees,
  } = useAttendanceSystem();

  const [saving, setSaving] = useState(false);
  const [radiusInput, setRadiusInput] = useState(String(geofenceRadius));
  const [radiusError, setRadiusError] = useState('');
  const [settings, setSettings] = useState({
    factoryName: 'AutoTech Precision Manufacturing - Plant 04',
    plantCoordinates: '18.5204° N, 73.8567° E',
  });
  const [graceSettings, setGraceSettings] = useState(getGraceSettings());
  const [authorizations, setAuthorizations] = useState(listGraceAuthorizations());
  const [graceTab, setGraceTab] = useState('all');
  const [graceSearch, setGraceSearch] = useState('');
  const [graceFormOpen, setGraceFormOpen] = useState(false);
  const [editingGrace, setEditingGrace] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [graceForm, setGraceForm] = useState({
    type: 'temporary', employeeIds: [], reason: '', destination: '', startDate: '', startTime: '',
    endDate: '', endTime: '', dailyMinutes: 120, weekdays: [1, 2, 3, 4, 5],
    validFrom: '', validUntil: '', allowedFrom: '', allowedUntil: '', remarks: '', enabled: true,
  });

  useEffect(() => {
    setRadiusInput(String(geofenceRadius));
  }, [geofenceRadius]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setSettings((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    const radius = Number(radiusInput);
    if (
      radiusInput.trim() === '' ||
      !Number.isInteger(radius) ||
      radius < MIN_GEOFENCE_RADIUS ||
      radius > MAX_GEOFENCE_RADIUS
    ) {
      setRadiusError(`Enter a whole number between ${MIN_GEOFENCE_RADIUS} and ${MAX_GEOFENCE_RADIUS} meters.`);
      return;
    }

    setRadiusError('');
    setGeofenceRadius(radius);
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      notify.success('Factory location and perimeter configuration updated.');
    }, 500);
  };

  const handleRadiusInputChange = (e) => {
    const { value } = e.target;
    setRadiusInput(value);

    if (value.trim() === '') {
      setRadiusError('');
      return;
    }

    const radius = Number(value);
    if (Number.isInteger(radius) && radius >= MIN_GEOFENCE_RADIUS && radius <= MAX_GEOFENCE_RADIUS) {
      setGeofenceRadius(radius);
      setRadiusError('');
    } else {
      setRadiusError(`Enter a whole number between ${MIN_GEOFENCE_RADIUS} and ${MAX_GEOFENCE_RADIUS} meters.`);
    }
  };

  const handleRadiusSliderChange = (e) => {
    setGeofenceRadius(Number(e.target.value));
    setRadiusError('');
  };

  const filteredAuthorizations = useMemo(() => authorizations.filter((item) => {
    const typeMatches = graceTab === 'all' || (graceTab === 'temporary' ? item.type === 'temporary' : item.type === 'daily');
    const query = graceSearch.toLowerCase();
    return typeMatches && (!query || `${item.employeeCode} ${item.employeeName} ${item.department} ${item.reason}`.toLowerCase().includes(query));
  }), [authorizations, graceSearch, graceTab]);

  const refreshAuthorizations = () => setAuthorizations(listGraceAuthorizations());
  const openGraceForm = (authorization = null) => {
    setEditingGrace(authorization);
    setGraceForm(authorization ? { ...graceForm, ...authorization, employeeIds: [authorization.employeeId] } : {
      type: 'temporary', employeeIds: [], reason: '', destination: '', startDate: '', startTime: '',
      endDate: '', endTime: '', dailyMinutes: 120, weekdays: [1, 2, 3, 4, 5],
      validFrom: '', validUntil: '', allowedFrom: '', allowedUntil: '', remarks: '', enabled: true,
    });
    setGraceFormOpen(true);
  };
  const saveGrace = (event) => {
    event.preventDefault();
    try {
      const employeeIds = editingGrace ? [editingGrace.employeeId] : graceForm.employeeIds;
      if (!employeeIds.length) throw new Error('Select at least one employee.');
      employeeIds.forEach((employeeId) => saveGraceAuthorization({ ...graceForm, employeeId }, employees, editingGrace?.id));
      setGraceFormOpen(false);
      refreshAuthorizations();
      notify.success(editingGrace ? 'Grace period authorization updated.' : `${employeeIds.length} authorization(s) created.`);
    } catch (error) {
      notify.error(error.message);
    }
  };
  const toggleGraceManagement = () => {
    const next = saveGraceSettings({ enabled: !graceSettings.enabled });
    setGraceSettings(next);
    notify.info(`Grace period management ${next.enabled ? 'enabled' : 'disabled'}.`);
  };
  const statusVariant = { Active: 'success', Scheduled: 'warning', Expired: 'default', Disabled: 'default', Revoked: 'danger', Exhausted: 'danger' };
  const summary = ['Active', 'Scheduled', 'Expired', 'Disabled'].reduce((result, status) => ({ ...result, [status]: authorizations.filter((item) => item.status === status).length }), {});

  return (
    <div className="settings-page animate-fade-in">
      <div className="settings-header">
        <div>
          <h1 className="page-title">System Settings & Mobile Killswitch</h1>
        </div>

        <button
          className="btn btn--primary"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? <Spinner size="sm" /> : <Save size={16} />} Save Configurations
        </button>
      </div>

      {/* ── 1. MASTER MOBILE ATTENDANCE KILLSWITCH CONTROL ── */}
      <div className={`killswitch-panel ${mobileKillswitchActive ? 'killswitch-panel--active' : ''}`}>
        <div className="killswitch-panel__body">
          <div className="killswitch-panel__icon-box">
            {mobileKillswitchActive ? (
              <ShieldAlert size={30} className="text-rose" />
            ) : (
              <Smartphone size={30} className="text-primary" />
            )}
          </div>

          <div className="killswitch-panel__info">
            <h2 className="killswitch-panel__title">Global Mobile Attendance Service</h2>
          </div>
        </div>

        <div className="killswitch-panel__action">
          <label className="switch switch--lg" title="Toggle Mobile Attendance Service">
            <input
              type="checkbox"
              checked={!mobileKillswitchActive}
              onChange={() => {
                toggleMobileKillswitch();
                if (!mobileKillswitchActive) {
                  notify.warning('Mobile Attendance Killswitch engaged. Mobile punches restricted.');
                } else {
                  notify.success('Mobile Attendance Service setting enabled.');
                }
              }}
            />
            <span className="slider slider--lg" />
          </label>
        </div>
      </div>

      {/* Killswitch Alert Banner when locked */}
      {mobileKillswitchActive && (
        <div className="killswitch-alert-box animate-fade-in">
          <AlertTriangle size={20} className="text-rose flex-shrink-0" />
          <div>
            <strong>Notice: Master Mobile Access Restriction Active</strong>
          </div>
        </div>
      )}

      {/* ── 2. GEOFENCE & LOCATION PERIMETER ── */}
      <form onSubmit={handleSave} className="settings-form">
        <Card className="settings-section">
          <h2 className="settings-section__title">
            <MapPin size={18} className="text-indigo" /> Geofence & Location Perimeter
          </h2>

          <div className="settings-fields-row">
            <FormInput
              id="factoryName"
              name="factoryName"
              label="Plant Facility Identifier"
              value={settings.factoryName}
              onChange={handleChange}
            />

            <FormInput
              id="plantCoordinates"
              name="plantCoordinates"
              label="GPS Reference Coordinates (Center Point)"
              value={settings.plantCoordinates}
              onChange={handleChange}
            />
          </div>

          <div className="geofence-slider-container">
            <div className="geofence-radius-header">
              <label className="form-label" style={{ marginBottom: 0 }}>Geofence Allowed Radius</label>
              <div className="geofence-radius-input">
                <input
                  id="geofence-radius"
                  name="geofenceRadius"
                  type="number"
                  min={MIN_GEOFENCE_RADIUS}
                  max={MAX_GEOFENCE_RADIUS}
                  step="1"
                  inputMode="numeric"
                  value={radiusInput}
                  onChange={handleRadiusInputChange}
                  aria-describedby={radiusError ? 'geofence-radius-error' : undefined}
                  aria-invalid={Boolean(radiusError)}
                />
                <span>meters</span>
              </div>
            </div>
            <input
              type="range"
              min={MIN_GEOFENCE_RADIUS}
              max={MAX_GEOFENCE_RADIUS}
              step="25"
              value={geofenceRadius}
              onChange={handleRadiusSliderChange}
              aria-label="Geofence allowed radius"
            />
            {radiusError && (
              <span id="geofence-radius-error" className="geofence-radius-error" role="alert">
                {radiusError}
              </span>
            )}
          </div>
        </Card>
      </form>

      <Card className="grace-management-section">
        <div className="grace-section-header">
          <div>
            <h2 className="settings-section__title">Employee Geofence Grace Period Management</h2>
          </div>
          <label className="switch" title="Toggle grace period management">
            <input type="checkbox" checked={graceSettings.enabled} onChange={toggleGraceManagement} />
            <span className="slider" />
          </label>
        </div>
        <div className="grace-summary-grid">
          <div><span>Total Authorizations</span><strong>{authorizations.length}</strong></div>
          <div><span>Currently Active</span><strong>{summary.Active}</strong></div>
          <div><span>Scheduled</span><strong>{summary.Scheduled}</strong></div>
          <div><span>Expired</span><strong>{summary.Expired}</strong></div>
          <div><span>Disabled</span><strong>{summary.Disabled}</strong></div>
        </div>
        <div className="grace-actions">
          <button className="btn btn--primary" onClick={() => openGraceForm()}><Plus size={16} /> Add Grace Period</button>
          <button className="btn btn--secondary" onClick={() => setHistoryOpen(true)}><History size={16} /> View Authorization History</button>
        </div>
        <div className="grace-tabs">
          {[['all', 'All Authorizations'], ['temporary', 'Temporary Outdoor Work'], ['daily', 'Daily Time-Based Grace Period']].map(([value, label]) => (
            <button key={value} className={`grace-tab ${graceTab === value ? 'grace-tab--active' : ''}`} onClick={() => setGraceTab(value)}>{label}</button>
          ))}
        </div>
        <div className="grace-toolbar">
          <input className="form-input" placeholder="Search employee, code or reason..." value={graceSearch} onChange={(event) => setGraceSearch(event.target.value)} />
        </div>
        <div className="grace-table-wrap"><table className="grace-table"><thead><tr><th>Employee</th><th>Department</th><th>Type</th><th>Reason</th><th>Duration</th><th>Validity</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {!filteredAuthorizations.length ? <tr><td colSpan="8" className="grace-empty">No grace period authorizations found.</td></tr> : filteredAuthorizations.map((item) => <tr key={item.id}>
            <td><strong>{item.employeeCode}</strong><br />{item.employeeName}</td><td>{item.department}</td>
            <td>{item.type === 'temporary' ? 'Temporary Outdoor' : 'Daily Time-Based'}</td><td>{item.reason}</td>
            <td>{item.type === 'daily' ? `${Math.floor(item.dailyMinutes / 60)}h ${item.dailyMinutes % 60}m / day` : `${item.startDate} ${item.startTime} – ${item.endDate} ${item.endTime}`}</td>
            <td>{item.type === 'daily' ? `${item.validFrom} – ${item.validUntil}` : `${item.startDate} – ${item.endDate}`}</td>
            <td><Badge variant={statusVariant[item.status] || 'default'}>{item.status}</Badge></td>
            <td><div className="grace-row-actions"><button className="btn-icon" title="Edit" onClick={() => openGraceForm(item)}><Pencil size={14} /></button><button className="btn-icon" title={item.enabled ? 'Disable' : 'Enable'} onClick={() => { setGraceAuthorizationState(item.id, !item.enabled); refreshAuthorizations(); }}><Power size={14} /></button><button className="btn-icon-danger" title="Revoke" onClick={() => setDeleteTarget(item)}><Trash2 size={14} /></button></div></td>
          </tr>)}
        </tbody></table></div>
      </Card>

      <ConfirmDialog isOpen={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={() => { revokeGraceAuthorization(deleteTarget.id, 'Revoked by administrator'); setDeleteTarget(null); refreshAuthorizations(); notify.success('Grace period authorization revoked.'); }} title="Revoke grace period authorization" message="This preserves the audit history and immediately prevents future outdoor attendance exemptions." confirmLabel="Revoke" danger />

      <Modal isOpen={graceFormOpen} onClose={() => setGraceFormOpen(false)} title={editingGrace ? 'Edit Grace Period' : 'Add Grace Period'} size="lg" footer={<><button className="btn btn--secondary" onClick={() => setGraceFormOpen(false)}>Cancel</button><button className="btn btn--primary" type="submit" form="grace-period-form">Save Authorization</button></>}>
        <form id="grace-period-form" className="grace-form" onSubmit={saveGrace}>
          <label>Grace period type<select className="form-input" value={graceForm.type} disabled={Boolean(editingGrace)} onChange={(event) => setGraceForm({ ...graceForm, type: event.target.value })}><option value="temporary">Temporary Outdoor Work Authorization</option><option value="daily">Daily Time-Based Grace Period</option></select></label>
          <label>Employee{editingGrace ? <input className="form-input" value={editingGrace.employeeName} disabled /> : <select className="form-input" multiple required value={graceForm.employeeIds} onChange={(event) => setGraceForm({ ...graceForm, employeeIds: Array.from(event.target.selectedOptions).map((option) => option.value) })}>{employees.filter((employee) => employee.status !== 'TERMINATED').map((employee) => <option key={employee.id} value={employee.id}>{employee.name} · {employee.employee_code}</option>)}</select>}</label>
          <label>Authorization reason<input className="form-input" required value={graceForm.reason} onChange={(event) => setGraceForm({ ...graceForm, reason: event.target.value })} /></label>
          <label>Work destination<input className="form-input" value={graceForm.destination} onChange={(event) => setGraceForm({ ...graceForm, destination: event.target.value })} /></label>
          {graceForm.type === 'temporary' ? <>
            <label>Start date<input className="form-input" type="date" required value={graceForm.startDate} onChange={(event) => setGraceForm({ ...graceForm, startDate: event.target.value })} /></label><label>Start time<input className="form-input" type="time" required value={graceForm.startTime} onChange={(event) => setGraceForm({ ...graceForm, startTime: event.target.value })} /></label>
            <label>End date<input className="form-input" type="date" required value={graceForm.endDate} onChange={(event) => setGraceForm({ ...graceForm, endDate: event.target.value })} /></label><label>End time<input className="form-input" type="time" required value={graceForm.endTime} onChange={(event) => setGraceForm({ ...graceForm, endTime: event.target.value })} /></label>
          </> : <>
            <label>Daily grace duration (minutes)<input className="form-input" type="number" min="1" required value={graceForm.dailyMinutes} onChange={(event) => setGraceForm({ ...graceForm, dailyMinutes: event.target.value })} /></label>
            <label>Applicable weekdays<select className="form-input" multiple value={graceForm.weekdays.map(String)} onChange={(event) => setGraceForm({ ...graceForm, weekdays: Array.from(event.target.selectedOptions).map((option) => Number(option.value)) })}><option value="1">Monday</option><option value="2">Tuesday</option><option value="3">Wednesday</option><option value="4">Thursday</option><option value="5">Friday</option><option value="6">Saturday</option><option value="0">Sunday</option></select></label>
            <label>Valid from<input className="form-input" type="date" required value={graceForm.validFrom} onChange={(event) => setGraceForm({ ...graceForm, validFrom: event.target.value })} /></label><label>Valid until<input className="form-input" type="date" required value={graceForm.validUntil} onChange={(event) => setGraceForm({ ...graceForm, validUntil: event.target.value })} /></label>
            <label>Allowed time from<input className="form-input" type="time" value={graceForm.allowedFrom} onChange={(event) => setGraceForm({ ...graceForm, allowedFrom: event.target.value })} /></label><label>Allowed time until<input className="form-input" type="time" value={graceForm.allowedUntil} onChange={(event) => setGraceForm({ ...graceForm, allowedUntil: event.target.value })} /></label>
          </>}
          <label className="grace-form-full">Remarks<textarea className="form-input" rows="2" value={graceForm.remarks} onChange={(event) => setGraceForm({ ...graceForm, remarks: event.target.value })} /></label>
          <label className="switch-label grace-form-full"><input type="checkbox" checked={graceForm.enabled} onChange={(event) => setGraceForm({ ...graceForm, enabled: event.target.checked })} /> Enabled</label>
        </form>
      </Modal>

      <Modal isOpen={historyOpen} onClose={() => setHistoryOpen(false)} title="Authorization History" size="lg">
        <div className="grace-history">{getGraceAuditLog().map((entry) => <div key={entry.id}><strong>{entry.action}</strong> · {entry.newValues.employeeName}<span>{new Date(entry.timestamp).toLocaleString()} · {entry.actor}</span></div>)}</div>
      </Modal>
    </div>
  );
}
