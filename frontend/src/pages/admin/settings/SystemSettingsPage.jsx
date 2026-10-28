import { useEffect, useState } from 'react';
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
  const MIN_GEOFENCE_RADIUS = 50;
  const MAX_GEOFENCE_RADIUS = 1000;
  const { notify } = useNotification();
  const {
    mobileKillswitchActive,
    toggleMobileKillswitch,
    geofenceRadius,
    setGeofenceRadius,
  } = useAttendanceSystem();

  const [saving, setSaving] = useState(false);
  const [radiusInput, setRadiusInput] = useState(String(geofenceRadius));
  const [radiusError, setRadiusError] = useState('');
  const [settings, setSettings] = useState({
    factoryName: 'AutoTech Precision Manufacturing - Plant 04',
    plantCoordinates: '18.5204° N, 73.8567° E',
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
            <small style={{ color: 'var(--color-text-muted)', fontSize: '12px', display: 'block', marginTop: '6px' }}>
              Specifies the maximum distance (within {geofenceRadius}m) from plant reference coordinates permitted for mobile GPS attendance punches.
            </small>
          </div>
        </Card>
      </form>
    </div>
  );
}
