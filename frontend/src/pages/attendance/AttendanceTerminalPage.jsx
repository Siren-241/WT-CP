import { useState } from 'react';
import { startAuthentication, browserSupportsWebAuthn } from '@simplewebauthn/browser';
import {
  AlertCircle,
  CheckCircle2,
  Fingerprint,
  LoaderCircle,
  LogIn,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import webauthnService from '@api/webauthnService';
import { parseApiError } from '@utils/errorHandler';
import './AttendanceTerminalPage.css';

const webAuthnSupported = browserSupportsWebAuthn();

const formatDateTime = (value) => (
  value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—'
);

export default function AttendanceTerminalPage() {
  const [verifying, setVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [punch, setPunch] = useState(null);

  async function handleVerify() {
    if (!webAuthnSupported || verifying) return;

    setVerifying(true);
    setErrorMessage('');
    setPunch(null);

    try {
      const { challengeId, options } = await webauthnService.getAuthenticationOptions();
      const response = await startAuthentication({ optionsJSON: options });
      const result = await webauthnService.verifyAuthentication({ challengeId, response });
      setPunch(result);
    } catch (error) {
      if (error?.name === 'NotAllowedError') {
        setErrorMessage(
          'Windows Hello was cancelled, timed out, or no employee passkey is enrolled on this device. Ask HR to enroll this employee first.'
        );
      } else {
        setErrorMessage(parseApiError(error));
      }
    } finally {
      setVerifying(false);
    }
  }

  return (
    <main className="terminal-kiosk">
      <header className="terminal-kiosk__header">
        <div className="terminal-kiosk__brand">
          <span className="terminal-kiosk__brand-icon"><Fingerprint size={24} /></span>
          <span>Factory Attendance</span>
        </div>
        <span className="terminal-kiosk__secure">
          <ShieldCheck size={15} /> Windows Hello verification
        </span>
      </header>

      <section className="terminal-kiosk__content">
        <div className={`terminal-kiosk__sensor ${verifying ? 'terminal-kiosk__sensor--active' : ''}`}>
          <Fingerprint size={92} strokeWidth={1.35} aria-hidden="true" />
          {verifying && <span className="terminal-kiosk__scan-line" />}
        </div>

        <p className="terminal-kiosk__eyebrow">Secure attendance terminal</p>
        <h1>{verifying ? 'Verify your identity' : 'Clock in or out'}</h1>
        <p className="terminal-kiosk__description">
          Tap below and verify with Windows Hello. The enrolled passkey identifies you and records
          the next attendance action.
        </p>

        {!webAuthnSupported && (
          <div className="terminal-kiosk__message terminal-kiosk__message--error" role="alert">
            <AlertCircle size={18} />
            This browser does not support WebAuthn. Open this page in a current version of Edge or Chrome.
          </div>
        )}

        {errorMessage && (
          <div className="terminal-kiosk__message terminal-kiosk__message--error" role="alert">
            <AlertCircle size={18} /> {errorMessage}
          </div>
        )}

        {punch && (
          <div className="terminal-kiosk__result" role="status">
            <CheckCircle2 size={22} />
            <div>
              <strong>{punch.employee.name}</strong>
              <span>
                {punch.action === 'CHECK_IN' ? 'Checked in' : 'Checked out'} at{' '}
                {formatDateTime(
                  punch.action === 'CHECK_IN'
                    ? punch.session.checkInTime
                    : punch.session.checkOutTime
                )}
              </span>
              <small>{punch.employee.employeeCode} · {punch.employee.departmentCode || 'No department'}</small>
            </div>
          </div>
        )}

        <button
          type="button"
          className="terminal-kiosk__verify-button"
          onClick={handleVerify}
          disabled={!webAuthnSupported || verifying}
        >
          {verifying ? (
            <LoaderCircle size={20} className="terminal-kiosk__spinner" />
          ) : punch?.action === 'CHECK_IN' ? (
            <LogOut size={20} />
          ) : (
            <LogIn size={20} />
          )}
          {verifying
            ? 'Waiting for Windows Hello…'
            : punch
              ? `Verify with Windows Hello · ${punch.action === 'CHECK_IN' ? 'Check out' : 'Check in'}`
              : 'Verify with Windows Hello'}
        </button>

        <p className="terminal-kiosk__privacy">
          Your fingerprint stays on this device. The site receives only a signed passkey response.
          If you have not enrolled yet, ask HR to set up your Windows Hello passkey.
        </p>
      </section>

      <footer className="terminal-kiosk__footer">
        <span>Attendance is recorded after identity verification.</span>
        <span>Prototype · WebAuthn</span>
      </footer>
    </main>
  );
}
