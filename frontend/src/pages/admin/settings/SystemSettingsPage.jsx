import { useState } from 'react';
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
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setSettings((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      notify.success('Factory location and perimeter configuration updated.');
    }, 500);
  };

  return (
    <div className="settings-page animate-fade-in">
      <div className="settings-header">
        <div>
          <h1 className="page-title">System Settings & Mobile Killswitch</h1>
          <p className="page-subtitle">
            Configure master attendance authorization policies and geofence radius boundaries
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
            <p className="killswitch-panel__desc">
              Master control for plant-wide mobile attendance access. When disabled, mobile GPS clock-in/out requests are restricted across all departments, requiring personnel to use physical terminal checkpoints.
            </p>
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
            <p>
              Mobile attendance authorization is disabled at the system level. Mobile clock-ins will require plant physical checkpoint validation until re-enabled.
            </p>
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
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
              <label className="form-label" style={{ marginBottom: 0 }}>Geofence Allowed Radius</label>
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
            <small style={{ color: 'var(--color-text-muted)', fontSize: '12px', display: 'block', marginTop: '6px' }}>
              Specifies the maximum distance (within {geofenceRadius}m) from plant reference coordinates permitted for mobile GPS attendance punches.
            </small>
          </div>
        </Card>
      </form>
    </div>
  );
}
