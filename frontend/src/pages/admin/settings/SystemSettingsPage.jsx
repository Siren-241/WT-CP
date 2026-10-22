import { useState } from 'react';
import Card from '@components/common/Card';
import FormInput from '@components/forms/FormInput';
import FormSelect from '@components/forms/FormSelect';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import Spinner from '@components/feedback/Spinner';
import {
  ShieldAlert,
  Smartphone,
  Radio,
  MapPin,
  Save,
  AlertTriangle,
} from 'lucide-react';
import './SystemSettingsPage.css';

export default function SystemSettingsPage() {
  const { notify } = useNotification();
  const {
    mobileKillswitchActive,
    toggleMobileKillswitch,
    geofenceRadius,
    setGeofenceRadius,
  } = useAttendanceSystem();

  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({
    factoryName: 'AutoTech Precision Manufacturing - Plant 04',
    plantCoordinates: '18.5204° N, 73.8567° E',
    rfidHeartbeatSecs: '5',
    otMultiplier: '1.5',
    autoApproveOtMins: '30',
    enforceMfa: true,
    hardwareSyncMode: 'LIVE_WEBSOCKET',
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setSettings((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      notify.success('Factory system parameters and telemetry settings saved.');
    }, 500);
  };

  return (
    <div className="settings-page animate-fade-in">
      <div className="settings-header">
        <div>
          <h1 className="page-title">System Settings & Mobile Killswitch</h1>
          <p className="page-subtitle">
            Configure master attendance killswitch policies, geofence radius boundaries, and hardware RFID sync
          </p>
        </div>

        <button
          className="btn btn--primary"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? <Spinner size="sm" /> : <Save size={16} />} Save Configurations
        </button>
      </div>

      {/* ── 1. PROMINENT MASTER MOBILE KILLSWITCH PANEL ── */}
      <div className={`killswitch-panel ${mobileKillswitchActive ? 'killswitch-panel--active' : ''}`}>
        <div className="killswitch-panel__body">
          <div className="killswitch-panel__icon-box">
            {mobileKillswitchActive ? (
              <ShieldAlert size={32} className="text-rose animate-pulse" />
            ) : (
              <Smartphone size={32} className="text-emerald" />
            )}
          </div>

          <div className="killswitch-panel__info">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h2 className="killswitch-panel__title">Global Mobile Attendance Service</h2>
              <span className={`killswitch-badge ${mobileKillswitchActive ? 'killswitch-badge--locked' : 'killswitch-badge--active'}`}>
                {mobileKillswitchActive ? '🛑 SERVICE LOCKED (KILLSWITCH ON)' : '🟢 ACTIVE & ONLINE'}
              </span>
            </div>
            <p className="killswitch-panel__desc">
              Master override switch. When locked, all mobile GPS clock-in/out requests are immediately rejected plant-wide regardless of department rules. Workers must punch via physical Hardware RFID turnstiles and Biometrics.
            </p>
          </div>
        </div>

        <div className="killswitch-panel__action">
          <label className="switch switch--lg">
            <input
              type="checkbox"
              checked={!mobileKillswitchActive}
              onChange={() => {
                toggleMobileKillswitch();
                if (!mobileKillswitchActive) {
                  notify.warning('EMERGENCY: Mobile Attendance Killswitch activated! Mobile punches blocked.');
                } else {
                  notify.success('Mobile Attendance Service restored system-wide.');
                }
              }}
            />
            <span className="slider slider--lg" />
          </label>
        </div>
      </div>

      {/* Killswitch Warning Message if activated */}
      {mobileKillswitchActive && (
        <div className="killswitch-alert-box animate-fade-in">
          <AlertTriangle size={20} className="text-rose flex-shrink-0" />
          <div>
            <strong>CRITICAL WARNING: System-Wide Mobile Lockout Active</strong>
            <p>
              Mobile app clients currently display: <em>&ldquo;Factory mobile attendance is temporarily disabled by Plant Administration. Please use the RFID Gate Scanner or Biometric Console to clock in.&rdquo;</em>
            </p>
          </div>
        </div>
      )}

      {/* ── 2. PLANT & GEOFENCE SETTINGS ── */}
      <form onSubmit={handleSave} className="settings-grid">
        <Card className="settings-section">
          <h2 className="settings-section__title">
            <MapPin size={18} className="text-indigo" /> Geofence & Location Perimeter
          </h2>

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

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <label className="form-label">Geofence Allowed Radius</label>
              <span className="font-mono text-indigo font-bold">{geofenceRadius} meters</span>
            </div>
            <input
              type="range"
              min="50"
              max="1000"
              step="25"
              value={geofenceRadius}
              onChange={(e) => setGeofenceRadius(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--color-primary)' }}
            />
            <small style={{ color: 'var(--color-text-muted)', fontSize: '11px', display: 'block', marginTop: '4px' }}>
              Worker mobile GPS accuracy must be within {geofenceRadius}m of plant coordinates for authorized punch.
            </small>
          </div>
        </Card>

        {/* ── 3. HARDWARE & RFID TURNSTILE TELEMETRY ── */}
        <Card className="settings-section">
          <h2 className="settings-section__title">
            <Radio size={18} className="text-emerald" /> Hardware Telemetry & Overtime Engine
          </h2>

          <FormSelect
            id="rfidHeartbeatSecs"
            name="rfidHeartbeatSecs"
            label="Turnstile RFID Heartbeat Interval"
            value={settings.rfidHeartbeatSecs}
            onChange={handleChange}
          >
            <option value="2">2 Seconds (High Throughput / Shift Change)</option>
            <option value="5">5 Seconds (Normal Plant Floor)</option>
            <option value="15">15 Seconds (Low Bandwidth)</option>
          </FormSelect>

          <FormInput
            id="otMultiplier"
            name="otMultiplier"
            label="Standard Overtime Payroll Multiplier"
            type="number"
            step="0.1"
            value={settings.otMultiplier}
            onChange={handleChange}
          />

          <FormInput
            id="autoApproveOtMins"
            name="autoApproveOtMins"
            label="Auto-Approve Overtime Threshold (Mins)"
            type="number"
            value={settings.autoApproveOtMins}
            onChange={handleChange}
          />

          <div className="toggle-group" style={{ marginTop: 'var(--space-2)' }}>
            <div className="toggle-label">
              <span className="toggle-title">Enforce MFA for Plant Supervisors</span>
              <span className="toggle-desc">Require TOTP authentication for shift manual override</span>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                name="enforceMfa"
                checked={settings.enforceMfa}
                onChange={handleChange}
              />
              <span className="slider" />
            </label>
          </div>
        </Card>
      </form>
    </div>
  );
}
