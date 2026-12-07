import { useCallback, useEffect, useMemo, useState } from 'react';
import { browserSupportsWebAuthn, startRegistration } from '@simplewebauthn/browser';
import {
  AlertCircle,
  CheckCircle2,
  Fingerprint,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useNotification } from '@context/NotificationContext';
import webauthnService from '@api/webauthnService';
import { parseApiError } from '@utils/errorHandler';
import './EmployeePasskeyEnrollmentPage.css';

const webAuthnSupported = browserSupportsWebAuthn();

const getEmployeeName = (employee) => (
  [employee.firstName, employee.lastName].filter(Boolean).join(' ') || employee.employeeCode
);

const formatDate = (value) => (
  value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—'
);

export default function EmployeePasskeyEnrollmentPage() {
  const { notify } = useNotification();
  const [employees, setEmployees] = useState([]);
  const [selectedEmployeeCode, setSelectedEmployeeCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadEnrollments = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const result = await webauthnService.getEnrollments();
      setEmployees(result);
      setSelectedEmployeeCode((current) => (
        result.some((employee) => employee.employeeCode === current)
          ? current
          : result.find((employee) => employee.credentialCount === 0)?.employeeCode
            || result[0]?.employeeCode
            || ''
      ));
    } catch (error) {
      setErrorMessage(parseApiError(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEnrollments();
  }, [loadEnrollments]);

  const selectedEmployee = useMemo(
    () => employees.find((employee) => employee.employeeCode === selectedEmployeeCode),
    [employees, selectedEmployeeCode]
  );

  async function handleEnrollment() {
    if (!selectedEmployee || selectedEmployee.credentialCount > 0 || enrolling) return;

    setEnrolling(true);
    setErrorMessage('');
    try {
      const { challengeId, options } = await webauthnService.getRegistrationOptions(
        selectedEmployee.employeeCode
      );
      const response = await startRegistration({ optionsJSON: options });
      await webauthnService.verifyRegistration({ challengeId, response });
      notify.success(`Windows Hello passkey enrolled for ${getEmployeeName(selectedEmployee)}.`);
      await loadEnrollments();
    } catch (error) {
      if (error?.name === 'NotAllowedError') {
        setErrorMessage('Windows Hello enrollment was cancelled or timed out. Ask the employee to try again.');
      } else {
        setErrorMessage(parseApiError(error));
      }
    } finally {
      setEnrolling(false);
    }
  }

  const hasPasskey = selectedEmployee?.credentialCount > 0;

  return (
    <section className="passkey-page">
      <header className="passkey-page__heading">
        <div>
          <p className="passkey-page__eyebrow">Attendance security</p>
          <h1>Fingerprint enrollment</h1>
          <p>Register one Windows Hello passkey for each employee who will use the attendance terminal.</p>
        </div>
        <button
          type="button"
          className="passkey-page__refresh"
          onClick={loadEnrollments}
          disabled={loading || enrolling}
          aria-label="Refresh enrollment status"
        >
          <RefreshCw size={17} /> Refresh
        </button>
      </header>

      <div className="passkey-page__privacy">
        <ShieldCheck size={21} />
        <div>
          <strong>Biometrics stay on the device</strong>
          <span>
            The browser never receives fingerprint images. Windows Hello verifies a passkey and
            shares only a signed response with this system.
          </span>
        </div>
      </div>

      {!webAuthnSupported && (
        <div className="passkey-page__alert" role="alert">
          <AlertCircle size={18} />
          This browser does not support WebAuthn. Use a current version of Edge or Chrome.
        </div>
      )}
      {errorMessage && (
        <div className="passkey-page__alert" role="alert">
          <AlertCircle size={18} /> {errorMessage}
        </div>
      )}

      <div className="passkey-page__panel">
        <div className="passkey-page__panel-heading">
          <div>
            <h2>Enroll an employee</h2>
            <p>The employee must be present at this computer to complete Windows Hello verification.</p>
          </div>
          <Fingerprint size={27} aria-hidden="true" />
        </div>

        <label className="passkey-page__field">
          <span>Employee</span>
          <select
            value={selectedEmployeeCode}
            onChange={(event) => setSelectedEmployeeCode(event.target.value)}
            disabled={loading || employees.length === 0 || enrolling}
          >
            {employees.length === 0 && <option value="">No active employees found</option>}
            {employees.map((employee) => (
              <option key={employee.employeeCode} value={employee.employeeCode}>
                {getEmployeeName(employee)} · {employee.employeeCode}
                {employee.credentialCount > 0 ? ' · Enrolled' : ''}
              </option>
            ))}
          </select>
        </label>

        {selectedEmployee && (
          <div className={`passkey-page__status ${hasPasskey ? 'passkey-page__status--complete' : ''}`}>
            {hasPasskey ? <CheckCircle2 size={19} /> : <Fingerprint size={19} />}
            <div>
              <strong>{hasPasskey ? 'Passkey already enrolled' : 'No passkey enrolled'}</strong>
              <span>
                {hasPasskey
                  ? `Enrolled ${formatDate(selectedEmployee.lastEnrolledAt)}`
                  : `Department: ${selectedEmployee.departmentCode || 'Not assigned'}`}
              </span>
            </div>
          </div>
        )}

        <button
          type="button"
          className="passkey-page__enroll"
          onClick={handleEnrollment}
          disabled={!webAuthnSupported || !selectedEmployee || hasPasskey || loading || enrolling}
        >
          {enrolling ? (
            <LoaderCircle size={19} className="passkey-page__spinner" />
          ) : hasPasskey ? (
            <CheckCircle2 size={19} />
          ) : (
            <Fingerprint size={19} />
          )}
          {enrolling ? 'Waiting for Windows Hello…' : hasPasskey ? 'Employee is enrolled' : 'Enroll with Windows Hello'}
        </button>
      </div>

      <div className="passkey-page__list-heading">
        <h2>Employee enrollment status</h2>
        <span>{employees.filter((employee) => employee.credentialCount > 0).length} of {employees.length} enrolled</span>
      </div>

      <div className="passkey-page__table-wrap">
        {loading ? (
          <div className="passkey-page__empty"><LoaderCircle size={20} className="passkey-page__spinner" /> Loading enrollment status…</div>
        ) : employees.length === 0 ? (
          <div className="passkey-page__empty">No active employees available for enrollment.</div>
        ) : (
          <table className="passkey-page__table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Department</th>
                <th>Passkey status</th>
                <th>Enrolled</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((employee) => (
                <tr key={employee.employeeCode}>
                  <td>
                    <strong>{getEmployeeName(employee)}</strong>
                    <small>{employee.employeeCode}</small>
                  </td>
                  <td>{employee.departmentCode || '—'}</td>
                  <td>
                    <span className={`passkey-page__badge ${employee.credentialCount ? 'passkey-page__badge--active' : ''}`}>
                      {employee.credentialCount ? 'Enrolled' : 'Not enrolled'}
                    </span>
                  </td>
                  <td>{formatDate(employee.lastEnrolledAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
