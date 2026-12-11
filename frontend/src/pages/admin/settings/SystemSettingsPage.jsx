import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Card from '@components/common/Card';
import Badge from '@components/common/Badge';
import FormInput from '@components/forms/FormInput';
import FormSelect from '@components/forms/FormSelect';
import Modal from '@components/feedback/Modal';
import { ROLES } from '@config/roles';
import { ROUTES } from '@router/routes';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import Spinner from '@components/feedback/Spinner';
import {
  ShieldAlert,
  Smartphone,
  MapPin,
  Save,
  AlertTriangle,
  UserPlus,
  ShieldCheck,
} from 'lucide-react';
import './SystemSettingsPage.css';

function parseCoordinateInput(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { valid: true, latitude: null, longitude: null };
  }

  const parts = trimmed.split(',').map((p) => p.trim());
  if (parts.length !== 2) {
    return { valid: false, error: 'Enter coordinates as "latitude, longitude" (e.g. 18.464672, 73.867073).' };
  }

  const parsePart = (part, negDir, posDir) => {
    const upper = part.toUpperCase();
    const cleaned = upper.replace(/[°\s]/g, '').replace(new RegExp(`[${negDir}${posDir}]$`), '');
    const num = Number(cleaned);
    if (!Number.isFinite(num)) return NaN;
    if (upper.endsWith(negDir) && num > 0) return -num;
    return num;
  };

  const lat = parsePart(parts[0], 'S', 'N');
  const lng = parsePart(parts[1], 'W', 'E');

  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return { valid: false, error: 'Latitude must be -90..90 and longitude must be -180..180.' };
  }

  return { valid: true, latitude: lat, longitude: lng };
}

export default function SystemSettingsPage() {
  const MIN_GEOFENCE_RADIUS = 50;
  const MAX_GEOFENCE_RADIUS = 1000;
  const { notify } = useNotification();
  const {
    mobileKillswitchActive,
    toggleMobileKillswitch,
    geofenceRadius,
    setGeofenceRadius,
    geofenceCoords,
    updateGeofenceSettings,
    employees,
    departments,
    addEmployee,
    syncWithBackend,
  } = useAttendanceSystem();

  const [saving, setSaving] = useState(false);
  const [radiusInput, setRadiusInput] = useState(String(geofenceRadius));
  const [radiusError, setRadiusError] = useState('');
  const [coordError, setCoordError] = useState('');
  const [settings, setSettings] = useState({
    factoryName: 'AutoTech Precision Manufacturing - Plant 04',
    plantCoordinates: '',
  });

  // HR Manager provisioning state (Super Admin only)
  const [isAddHrOpen, setIsAddHrOpen] = useState(false);
  const [isCreatingHr, setIsCreatingHr] = useState(false);
  const [hrFormErrors, setHrFormErrors] = useState({});
  const defaultHrDept = useMemo(() => {
    const hrDept = departments.find((d) =>
      String(d.name || '').toLowerCase().includes('hr') ||
      String(d.department_code || '').toUpperCase().startsWith('HR')
    );
    return hrDept?.department_code || departments[0]?.department_code || 'DEFAULT';
  }, [departments]);

  const [hrForm, setHrForm] = useState({
    name: '',
    email: '',
    departmentCode: '',
    password: '',
  });

  const hrManagers = useMemo(
    () => employees.filter((e) => e.role === ROLES.HR_MANAGER),
    [employees]
  );

  const handleOpenAddHr = () => {
    setHrForm({
      name: '',
      email: '',
      departmentCode: defaultHrDept,
      password: '',
    });
    setHrFormErrors({});
    setIsAddHrOpen(true);
  };

  const handleCreateHr = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!hrForm.name.trim()) errs.name = 'Full Name is required';
    if (!hrForm.email.trim()) {
      errs.email = 'Work Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(hrForm.email.trim())) {
      errs.email = 'Enter a valid email address';
    }
    if (!hrForm.password || hrForm.password.length < 6) {
      errs.password = 'Password must be at least 6 characters long';
    }
    if (Object.keys(errs).length > 0) {
      setHrFormErrors(errs);
      return;
    }

    setIsCreatingHr(true);
    try {
      const code = `EMP-HR-${Date.now().toString().slice(-4)}`;
      await addEmployee({
        employee_code: code,
        name: hrForm.name.trim(),
        email: hrForm.email.trim().toLowerCase(),
        role: ROLES.HR_MANAGER,
        department_code: hrForm.departmentCode || defaultHrDept,
        salary_type: 'Monthly',
        base_salary: 0,
        status: 'ACTIVE',
        password: hrForm.password.trim(),
      });
      await syncWithBackend();
      setIsAddHrOpen(false);
      notify.success(`HR Manager ${hrForm.name.trim()} (${code}) created successfully.`);
    } catch (err) {
      notify.error(err?.response?.data?.message || err?.message || 'Failed to create HR Manager.');
    } finally {
      setIsCreatingHr(false);
    }
  };

  useEffect(() => {
    setRadiusInput(String(geofenceRadius));
  }, [geofenceRadius]);

  useEffect(() => {
    if (geofenceCoords?.latitude !== null && geofenceCoords?.latitude !== undefined && geofenceCoords?.longitude !== null && geofenceCoords?.longitude !== undefined) {
      setSettings((prev) => ({
        ...prev,
        plantCoordinates: `${geofenceCoords.latitude}, ${geofenceCoords.longitude}`,
      }));
    }
  }, [geofenceCoords]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'plantCoordinates') setCoordError('');
    setSettings((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSave = async (e) => {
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

    const parsedCoords = parseCoordinateInput(settings.plantCoordinates);
    if (!parsedCoords.valid) {
      setCoordError(parsedCoords.error);
      return;
    }

    setRadiusError('');
    setCoordError('');
    setSaving(true);
    try {
      await updateGeofenceSettings({
        geofenceLatitude: parsedCoords.latitude,
        geofenceLongitude: parsedCoords.longitude,
        geofenceRadiusMeters: radius,
      });
      notify.success('Factory location and perimeter configuration saved to database.');
    } catch (err) {
      notify.error(err?.response?.data?.message || err?.message || 'Failed to save geofence configuration.');
    } finally {
      setSaving(false);
    }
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
              placeholder="e.g. 18.464672, 73.867073 (leave blank to disable)"
              value={settings.plantCoordinates}
              error={coordError}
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

      {/* ── 3. HR MANAGER ACCESS PROVISIONING (SUPER ADMIN ONLY) ── */}
      <Card className="settings-section">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '16px',
          }}
        >
          <div>
            <h2 className="settings-section__title" style={{ marginBottom: '6px' }}>
              <ShieldCheck size={18} className="text-indigo" /> HR Manager Provisioning
            </h2>
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--color-text-secondary)', maxWidth: '640px' }}>
              Only a Super Admin can create HR Manager accounts. Employees added in HR onboarding always receive the standard Employee role regardless of department name.
            </p>
            <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <Badge variant="primary">{hrManagers.length} HR Manager(s) active</Badge>
              <Link to={ROUTES.ADMIN.USER_MANAGEMENT} style={{ fontSize: '13px', fontWeight: 500 }}>
                Manage all roles &rarr;
              </Link>
            </div>
          </div>

          <button
            type="button"
            className="btn btn--primary"
            onClick={handleOpenAddHr}
          >
            <UserPlus size={16} /> Add HR Manager
          </button>
        </div>
      </Card>

      <Modal
        isOpen={isAddHrOpen}
        onClose={() => !isCreatingHr && setIsAddHrOpen(false)}
        title="Add HR Manager Account"
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setIsAddHrOpen(false)}
              disabled={isCreatingHr}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-hr-manager-form"
              className="btn btn--primary"
              disabled={isCreatingHr}
            >
              {isCreatingHr ? <Spinner size="sm" /> : <UserPlus size={16} />}
              {isCreatingHr ? ' Creating HR Account…' : ' Create HR Manager'}
            </button>
          </>
        }
      >
        <form
          id="add-hr-manager-form"
          onSubmit={handleCreateHr}
          style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
          noValidate
        >
          <FormInput
            id="hr-mgr-name"
            label="Full Name"
            placeholder="e.g. Priya Sharma"
            value={hrForm.name}
            onChange={(e) => {
              setHrForm((prev) => ({ ...prev, name: e.target.value }));
              if (hrFormErrors.name) setHrFormErrors((prev) => ({ ...prev, name: undefined }));
            }}
            error={hrFormErrors.name}
            required
          />
          <FormInput
            id="hr-mgr-email"
            label="Work Email"
            type="email"
            placeholder="e.g. priya.hr@factory.internal"
            value={hrForm.email}
            onChange={(e) => {
              setHrForm((prev) => ({ ...prev, email: e.target.value }));
              if (hrFormErrors.email) setHrFormErrors((prev) => ({ ...prev, email: undefined }));
            }}
            error={hrFormErrors.email}
            required
          />
          <FormSelect
            id="hr-mgr-dept"
            label="Assigned Department"
            value={hrForm.departmentCode}
            onChange={(e) => setHrForm((prev) => ({ ...prev, departmentCode: e.target.value }))}
            options={departments.map((d) => ({
              value: d.department_code,
              label: `${d.name} (${d.department_code})`,
            }))}
          />
          <FormInput
            id="hr-mgr-password"
            label="Initial Password"
            type="password"
            placeholder="Min. 6 characters"
            value={hrForm.password}
            onChange={(e) => {
              setHrForm((prev) => ({ ...prev, password: e.target.value }));
              if (hrFormErrors.password) setHrFormErrors((prev) => ({ ...prev, password: undefined }));
            }}
            error={hrFormErrors.password}
            required
          />
        </form>
      </Modal>
    </div>
  );
}
