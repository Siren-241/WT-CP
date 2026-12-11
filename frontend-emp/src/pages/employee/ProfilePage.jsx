import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowSquareOut,
  Camera,
  Fingerprint,
  Key,
  ShieldCheck,
} from '@phosphor-icons/react';
import { useAuth } from '@auth/useAuth';
import { ENV } from '@config/env';
import { HR_PORTAL_ROLES } from '@config/roles';
import { useToast } from '@context/toastState';
import employeeService from '@api/employeeService';
import { formatTime } from '@utils/formatters';
import { parseApiError } from '@utils/errorHandler';
import Button from '@components/Button';
import Badge from '@components/Badge';
import Banner from '@components/Banner';
import Modal from '@components/Modal';
import ChangePasswordModal from '@components/ChangePasswordModal';
import { Skeleton } from '@components/FeedbackPrimitives';
import './ProfilePage.css';

export default function ProfilePage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const employeeCode = user?.employeeCode || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState(null);
  const [department, setDepartment] = useState(null);
  const [shift, setShift] = useState(null);
  const [passwordOpen, setPasswordOpen] = useState(false);

  // Face template update / enrollment modal state
  const [faceModalOpen, setFaceModalOpen] = useState(false);
  const [faceCamState, setFaceCamState] = useState('idle'); // idle | starting | ready | blocked | unsupported
  const [faceError, setFaceError] = useState('');
  const [faceSaving, setFaceSaving] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const stopFaceCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startFaceCamera = useCallback(async () => {
    setFaceError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setFaceCamState('unsupported');
      setFaceError('Camera access is not supported in this browser.');
      return;
    }

    stopFaceCamera();
    setFaceCamState('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 480 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setFaceCamState('ready');
    } catch (err) {
      setFaceCamState('blocked');
      if (err?.name === 'NotAllowedError') {
        setFaceError('Camera access was blocked. Allow camera permission in browser settings and retry.');
      } else if (err?.name === 'NotFoundError') {
        setFaceError('No camera device was detected on this workstation.');
      } else if (err?.name === 'NotReadableError') {
        setFaceError('Your webcam is currently in use by another application.');
      } else {
        setFaceError(err?.message || 'Unable to start camera preview.');
      }
    }
  }, [stopFaceCamera]);

  useEffect(() => {
    if (faceModalOpen) {
      startFaceCamera();
    } else {
      stopFaceCamera();
      setFaceCamState('idle');
      setFaceError('');
    }
    return () => {
      stopFaceCamera();
    };
  }, [faceModalOpen, startFaceCamera, stopFaceCamera]);

  async function handleSaveFaceTemplate() {
    if (faceSaving || !employeeCode) return;
    const useDemoSnapshot = ENV.DEMO_MODE && (!videoRef.current || faceCamState !== 'ready');
    if (!useDemoSnapshot && (!videoRef.current || faceCamState !== 'ready')) return;

    setFaceSaving(true);
    setFaceError('');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');
      if (useDemoSnapshot) {
        ctx.fillStyle = '#0F4C5C';
        ctx.fillRect(0, 0, 480, 480);
      } else {
        ctx.drawImage(videoRef.current, 0, 0, 480, 480);
      }

      const blob = await new Promise((resolve) =>
        canvas.toBlob((res) => resolve(res), 'image/jpeg', 0.85)
      );
      if (!blob) throw new Error('Could not capture frame from webcam.');

      const formData = new FormData();
      formData.append('image', blob, 'face-template.jpg');
      await employeeService.enrollBiometrics(employeeCode, formData);

      const wasEnrolled = Boolean(profile?.hasBiometricData);
      setProfile((prev) => ({ ...(prev || {}), hasBiometricData: true }));
      stopFaceCamera();
      setFaceModalOpen(false);
      notify.success(
        wasEnrolled
          ? 'Face template updated successfully.'
          : 'Face template enrolled successfully. You can now check in via Web Portal.'
      );
    } catch (err) {
      setFaceError(parseApiError(err));
    } finally {
      setFaceSaving(false);
    }
  }

  const loadProfile = useCallback(async () => {
    if (!employeeCode) return;
    setLoading(true);
    setError('');
    try {
      const [empRes, deptsRes, shiftsRes] = await Promise.allSettled([
        employeeService.getEmployee(employeeCode),
        employeeService.getDepartments(),
        employeeService.getShifts(),
      ]);

      const empData = empRes.status === 'fulfilled' ? empRes.value : user;
      setProfile(empData);

      const allDepts = deptsRes.status === 'fulfilled' ? deptsRes.value : [];
      const deptCode = empData?.departmentCode || user?.departmentCode;
      setDepartment(allDepts.find((d) => d.departmentCode === deptCode) || null);

      const allShifts = shiftsRes.status === 'fulfilled' ? shiftsRes.value : [];
      const shiftId = empData?.shiftId || user?.shiftId;
      setShift(
        allShifts.find((s) => s.id === shiftId) ||
          allShifts.find((s) => s.shiftName === user?.shiftName) ||
          null
      );
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setLoading(false);
    }
  }, [employeeCode, user]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const fullName =
    [profile?.firstName || user?.firstName, profile?.lastName || user?.lastName]
      .filter(Boolean)
      .join(' ') ||
    user?.name ||
    employeeCode;

  const isActive = profile?.isActive ?? user?.isActive ?? true;
  const hasBiometric = Boolean(profile?.hasBiometricData);

  return (
    <div className="profile-stack">
      <header className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-header__title">My Profile</h1>
          <p className="page-header__subtitle">
            View your employment details, assigned shift schedule, and account security settings.
          </p>
        </div>
        <div className="page-header__actions">
          <Button onClick={() => setPasswordOpen(true)}>
            <Key size={18} aria-hidden="true" />
            Change Password
          </Button>
        </div>
      </header>

      {error && (
        <Banner
          tone="danger"
          title="Could not load profile"
          action={
            <Button variant="secondary" size="sm" onClick={loadProfile}>
              Retry
            </Button>
          }
        >
          {error}
        </Banner>
      )}

      <div className="profile-grid">
        <section className="panel" aria-label="Personal and job information">
          <div className="panel__header">
            <h2 className="panel__title">Personal &amp; Job Information</h2>
            <Badge tone={isActive ? 'success' : 'danger'}>
              {isActive ? 'ACTIVE' : 'INACTIVE'}
            </Badge>
          </div>

          {loading ? (
            <div style={{ padding: 'var(--space-6)' }}>
              <Skeleton height="200px" />
            </div>
          ) : (
            <dl className="profile-kv-grid">
              <div>
                <dt className="profile-kv__label">Employee Code</dt>
                <dd className="profile-kv__value">
                  <Badge tone="neutral">
                    <span className="mono">{employeeCode}</span>
                  </Badge>
                </dd>
              </div>
              <div>
                <dt className="profile-kv__label">Full Name</dt>
                <dd className="profile-kv__value">{fullName}</dd>
              </div>
              <div>
                <dt className="profile-kv__label">Email Address</dt>
                <dd className="profile-kv__value">{profile?.email || user?.email || '-'}</dd>
              </div>
              <div>
                <dt className="profile-kv__label">Phone Number</dt>
                <dd className="profile-kv__value tabular-nums">
                  {profile?.phone || user?.phone || '-'}
                </dd>
              </div>
              <div>
                <dt className="profile-kv__label">Portal Role</dt>
                <dd className="profile-kv__value">
                  <Badge tone="info">{profile?.role || user?.role || 'EMPLOYEE'}</Badge>
                </dd>
              </div>
              <div>
                <dt className="profile-kv__label">Department</dt>
                <dd className="profile-kv__value">
                  {department?.name || user?.departmentName || '-'}{' '}
                  {(profile?.departmentCode || user?.departmentCode) && (
                    <span className="mono" style={{ color: 'var(--text-muted)' }}>
                      ({profile?.departmentCode || user?.departmentCode})
                    </span>
                  )}
                </dd>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <dt className="profile-kv__label">Assigned Shift</dt>
                <dd className="profile-kv__value">
                  {shift ? (
                    <span>
                      {shift.shiftName} ({formatTime(shift.startTime)} - {formatTime(shift.endTime)}, Break:{' '}
                      {shift.breakDurationMinutes} mins, OT Buffer: {shift.otLimitBufferMinutes} mins)
                    </span>
                  ) : (
                    user?.shiftName || 'Not assigned'
                  )}
                </dd>
              </div>
            </dl>
          )}
        </section>

        <section className="panel" aria-label="Verification and security">
          <div className="panel__header">
            <h2 className="panel__title">Verification &amp; Security</h2>
            <ShieldCheck size={20} color="var(--color-primary)" aria-hidden="true" />
          </div>

          <div className="security-body">
            <div className="security-status-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <Camera size={20} color="var(--color-primary)" aria-hidden="true" />
                <div>
                  <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                    Face Recognition Template
                  </div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                    Used for Web Portal camera check-in &amp; verification
                  </div>
                </div>
              </div>
              <div className="security-status-actions">
                <Badge tone={hasBiometric ? 'success' : 'warning'}>
                  {hasBiometric ? 'Enrolled' : 'Not Enrolled'}
                </Badge>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setFaceModalOpen(true)}
                >
                  <Camera size={16} aria-hidden="true" />
                  {hasBiometric ? 'Update Face' : 'Enroll Face'}
                </Button>
              </div>
            </div>

            <div className="security-status-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <Fingerprint size={20} color="var(--color-primary)" aria-hidden="true" />
                <div>
                  <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                    Biometric / Passkey Template
                  </div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                    Used for factory terminal verification
                  </div>
                </div>
              </div>
              <Badge tone={hasBiometric ? 'success' : 'warning'}>
                {hasBiometric ? 'Enrolled' : 'Not Enrolled'}
              </Badge>
            </div>

            <Banner tone="info" title="Windows Hello & Factory Kiosk">
              {HR_PORTAL_ROLES.includes(profile?.role || user?.role)
                ? 'This portal records your personal attendance, leaves, and payslip. All HR approvals, employee management, and shift administration must be done in the HR Portal.'
                : 'If your passkey or biometric template is not enrolled yet, visit HR Passkey Enrollment on the plant HR workstation or use the Factory Kiosk Terminal once enrolled.'}
            </Banner>

            <div className="security-links">
              {HR_PORTAL_ROLES.includes(profile?.role || user?.role) && (
                <a
                  href={ENV.HR_PORTAL_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="ui-btn ui-btn--secondary ui-btn--sm"
                >
                  <ArrowSquareOut size={15} aria-hidden="true" />
                  Open HR Management Portal
                </a>
              )}
              <a
                href={`${ENV.HR_PORTAL_URL}/hr/passkeys`}
                target="_blank"
                rel="noreferrer"
                className="ui-btn ui-btn--secondary ui-btn--sm"
              >
                <ArrowSquareOut size={15} aria-hidden="true" />
                HR Passkey Enrollment
              </a>
              <a
                href={`${ENV.HR_PORTAL_URL}/attendance/terminal`}
                target="_blank"
                rel="noreferrer"
                className="ui-btn ui-btn--secondary ui-btn--sm"
              >
                <ArrowSquareOut size={15} aria-hidden="true" />
                Factory Kiosk Terminal
              </a>
            </div>
          </div>
        </section>
      </div>

      <ChangePasswordModal
        isOpen={passwordOpen}
        onClose={() => setPasswordOpen(false)}
      />

      <Modal
        isOpen={faceModalOpen}
        onClose={() => {
          if (!faceSaving) setFaceModalOpen(false);
        }}
        title={hasBiometric ? 'Update Face Recognition Template' : 'Enroll Face Recognition Template'}
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setFaceModalOpen(false)}
              disabled={faceSaving}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveFaceTemplate}
              loading={faceSaving}
              disabled={(!ENV.DEMO_MODE && faceCamState !== 'ready') || faceSaving}
            >
              <Camera size={17} aria-hidden="true" />
              {hasBiometric ? 'Capture & Update Face' : 'Capture & Enroll Face'}
            </Button>
          </>
        }
      >
        <div className="profile-face-modal">
          <p className="profile-face-modal__hint">
            Position your face cleanly inside the frame in even lighting. Only one clear face should be visible.
          </p>

          <div className="profile-face-frame">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="profile-face-video"
              aria-label="Live webcam preview for face template capture"
            />
            <div className="profile-face-guide" aria-hidden="true" />
            {faceCamState === 'starting' && (
              <div className="profile-face-overlay">Starting camera...</div>
            )}
            {(faceCamState === 'blocked' || faceCamState === 'unsupported') && (
              <div className="profile-face-overlay">
                <span>Camera unavailable</span>
                <Button variant="secondary" size="sm" onClick={startFaceCamera}>
                  Retry Camera
                </Button>
              </div>
            )}
          </div>

          {faceError && (
            <Banner tone="danger" title="Face capture issue">
              {faceError}
            </Banner>
          )}
        </div>
      </Modal>
    </div>
  );
}
