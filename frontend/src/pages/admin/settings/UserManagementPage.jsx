import { useState, useMemo } from 'react';
import DataTable from '@components/tables/DataTable';
import Card from '@components/common/Card';
import Badge from '@components/common/Badge';
import Avatar from '@components/common/Avatar';
import Modal from '@components/feedback/Modal';
import ConfirmDialog from '@components/feedback/ConfirmDialog';
import FormInput from '@components/forms/FormInput';
import FormSelect from '@components/forms/FormSelect';
import { ROLES } from '@config/roles';
import { useNotification } from '@context/NotificationContext';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { UserPlus } from 'lucide-react';

export default function UserManagementPage() {
  const { notify } = useNotification();
  const { employees, addEmployee, updateEmployee, deleteEmployee, syncWithBackend } = useAttendanceSystem();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  // Add HR / Admin Modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newUserData, setNewUserData] = useState({ name: '', email: '', role: ROLES.HR_MANAGER, password: '' });
  const [formErrors, setFormErrors] = useState({});

  // Confirmation dialog targets
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [reactivateTarget, setReactivateTarget] = useState(null);
  const [pendingRoleChange, setPendingRoleChange] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null); // Delete target

  // Prevent repeated submissions
  const [isProcessing, setIsProcessing] = useState(false);

  // Map real database employees to portal users
  const users = useMemo(() => {
    return employees.map((emp) => ({
      id: emp.employee_code || emp.id,
      employee_code: emp.employee_code || emp.id,
      name: emp.name || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.employee_code,
      email: emp.email || `${(emp.employee_code || 'user').toLowerCase()}@factory.internal`,
      role: emp.role || 'EMPLOYEE',
      status: emp.isActive !== false && emp.status !== 'SUSPENDED' && emp.status !== 'INACTIVE' ? 'ACTIVE' : 'SUSPENDED',
      lastLogin: emp.isActive !== false ? 'Active in System' : 'Suspended',
    }));
  }, [employees]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const q = search.toLowerCase();
      const matchesSearch =
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.employee_code.toLowerCase().includes(q);
      const matchesRole = roleFilter ? u.role === roleFilter : true;
      return matchesSearch && matchesRole;
    });
  }, [users, search, roleFilter]);

  // Handle role selection change from dropdown
  const handleRoleSelectChange = (user, newRole) => {
    if (!user || user.role === newRole) return;
    setPendingRoleChange({ user, newRole });
  };

  // Confirm role change in database
  const handleConfirmRoleChange = async () => {
    if (!pendingRoleChange || isProcessing) return;
    setIsProcessing(true);
    const { user, newRole } = pendingRoleChange;
    try {
      await updateEmployee(user.employee_code || user.id, { role: newRole });
      await syncWithBackend();
      notify.success(`Role for ${user.name} (${user.employee_code}) updated to ${newRole}.`);
      setPendingRoleChange(null);
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to update user role');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle suspend confirmation in database
  const handleConfirmSuspend = async () => {
    if (!suspendTarget || isProcessing) return;
    setIsProcessing(true);
    try {
      await updateEmployee(suspendTarget.employee_code || suspendTarget.id, {
        isActive: false,
        status: 'SUSPENDED',
      });
      await syncWithBackend();
      notify.success(`User ${suspendTarget.name} (${suspendTarget.employee_code}) suspended successfully.`);
      setSuspendTarget(null);
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to suspend user');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle reactivate confirmation in database
  const handleConfirmReactivate = async () => {
    if (!reactivateTarget || isProcessing) return;
    setIsProcessing(true);
    try {
      await updateEmployee(reactivateTarget.employee_code || reactivateTarget.id, {
        isActive: true,
        status: 'ACTIVE',
      });
      await syncWithBackend();
      notify.success(`User ${reactivateTarget.name} (${reactivateTarget.employee_code}) reactivated successfully.`);
      setReactivateTarget(null);
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to reactivate user');
    } finally {
      setIsProcessing(false);
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!newUserData.name.trim()) {
      errors.name = 'Full Name is required';
    }
    if (!newUserData.email.trim()) {
      errors.email = 'Work Email is required';
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(newUserData.email.trim())) {
        errors.email = 'Please enter a valid email address';
      }
    }
    if (!newUserData.role) {
      errors.role = 'Role is required';
    }
    if (!newUserData.password || !newUserData.password.trim()) {
      errors.password = 'Initial password is required';
    } else if (newUserData.password.length < 6) {
      errors.password = 'Password must be at least 6 characters long';
    }
    return errors;
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      notify.error('Please fix the form errors before submitting');
      return;
    }

    setIsProcessing(true);
    try {
      const prefix = newUserData.role === ROLES.SUPER_ADMIN ? 'ADMIN' : 'HR';
      const code = `EMP-${prefix}-${Date.now().toString().slice(-4)}`;
      await addEmployee({
        employee_code: code,
        name: newUserData.name.trim(),
        email: newUserData.email.trim(),
        role: newUserData.role,
        department_code: 'DEPT-SYSADMIN',
        status: 'ACTIVE',
        password: newUserData.password.trim(),
      });
      await syncWithBackend();
      setIsAddModalOpen(false);
      setNewUserData({ name: '', email: '', role: ROLES.HR_MANAGER, password: '' });
      setFormErrors({});
      notify.success(`User ${newUserData.name} (${code}) added to database successfully.`);
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to create user in database');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCloseModal = () => {
    setIsAddModalOpen(false);
    setNewUserData({ name: '', email: '', role: ROLES.HR_MANAGER });
    setFormErrors({});
  };

  const handleDeleteUser = async () => {
    if (!confirmTarget || isProcessing) return;
    setIsProcessing(true);
    try {
      await deleteEmployee(confirmTarget.employee_code || confirmTarget.id);
      await syncWithBackend();
      setConfirmTarget(null);
      notify.success(`User ${confirmTarget.name} removed from database.`);
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to delete user');
    } finally {
      setIsProcessing(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'User',
      render: (val, row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          <Avatar name={val} size="sm" />
          <div>
            <div style={{ fontWeight: 'var(--font-medium)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>{val}</span>
              <code style={{ fontSize: '11px', background: 'var(--color-surface-sunken)', padding: '1px 5px', borderRadius: '3px' }}>
                {row.employee_code}
              </code>
            </div>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>{row.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      label: 'Assigned Role',
      render: (role, row) => (
        <select
          className="form-input form-select"
          value={role}
          onChange={(e) => handleRoleSelectChange(row, e.target.value)}
          disabled={isProcessing}
          aria-label={`Assigned role for ${row.name}`}
          style={{ padding: '4px 8px', fontSize: 'var(--text-xs)', width: 'auto' }}
        >
          <option value={ROLES.SUPER_ADMIN}>SUPER_ADMIN</option>
          <option value={ROLES.HR_MANAGER}>HR_MANAGER</option>
          <option value={ROLES.SUPERVISOR}>SUPERVISOR</option>
          <option value={ROLES.EMPLOYEE}>EMPLOYEE</option>
        </select>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => (
        <Badge variant={val === 'ACTIVE' ? 'success' : 'danger'}>
          {val}
        </Badge>
      ),
    },
    {
      key: 'lastLogin',
      label: 'Last Active',
      render: (val) => (
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
          {val}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (_, row) => (
        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          {row.status === 'ACTIVE' ? (
            <button
              className="btn btn--ghost btn--sm"
              onClick={() => setSuspendTarget(row)}
              title="Suspend Account"
              disabled={isProcessing}
            >
              ⏸ Suspend
            </button>
          ) : (
            <button
              className="btn btn--ghost btn--sm"
              onClick={() => setReactivateTarget(row)}
              title="Reactivate Account"
              disabled={isProcessing}
            >
              ▶ Reactivate
            </button>
          )}
          <button
            className="btn btn--danger btn--sm"
            onClick={() => setConfirmTarget(row)}
            title="Delete Account"
            disabled={isProcessing}
          >
            🗑
          </button>
        </div>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-4)' }}>
        <div>
          <h1 className="page-title">User & Role Management</h1>
          <p className="page-subtitle">Manage administrative privileges and authenticated portal accounts</p>
        </div>
        <button
          id="add-hr-admin-btn"
          className="btn btn--primary"
          onClick={() => setIsAddModalOpen(true)}
        >
          <UserPlus size={16} />
          <span>+ Add HR / Admin</span>
        </button>
      </div>

      <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center', flexWrap: 'wrap' }}>
        <input
          type="text"
          className="form-input"
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: '320px' }}
        />
        <select
          className="form-input form-select"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          style={{ maxWidth: '240px' }}
        >
          <option value="">All Roles ({users.length})</option>
          <option value={ROLES.SUPER_ADMIN}>Super Admins ({users.filter((u) => u.role === ROLES.SUPER_ADMIN).length})</option>
          <option value={ROLES.HR_MANAGER}>HR Managers ({users.filter((u) => u.role === ROLES.HR_MANAGER).length})</option>
          <option value={ROLES.SUPERVISOR}>Supervisors ({users.filter((u) => u.role === ROLES.SUPERVISOR).length})</option>
          <option value={ROLES.EMPLOYEE}>Employees ({users.filter((u) => u.role === ROLES.EMPLOYEE).length})</option>
        </select>
      </div>

      <Card padding="none">
        <DataTable
          columns={columns}
          data={filteredUsers}
          emptyMessage="No matching system users found."
        />
      </Card>

      {/* Add HR / Admin Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={handleCloseModal}
        title="Add HR / Admin"
        size="md"
      >
        <form onSubmit={handleCreateUser} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <FormInput
            id="newUserName"
            name="name"
            label="Full Name"
            placeholder="e.g. Jane Doe"
            value={newUserData.name}
            error={formErrors.name}
            onChange={(e) => {
              setNewUserData((p) => ({ ...p, name: e.target.value }));
              if (formErrors.name) setFormErrors((p) => ({ ...p, name: null }));
            }}
            required
          />
          <FormInput
            id="newUserEmail"
            name="email"
            label="Work Email"
            type="email"
            placeholder="e.g. jane@enterprise.internal"
            value={newUserData.email}
            error={formErrors.email}
            onChange={(e) => {
              setNewUserData((p) => ({ ...p, email: e.target.value }));
              if (formErrors.email) setFormErrors((p) => ({ ...p, email: null }));
            }}
            required
          />
          <FormSelect
            id="newUserRole"
            name="role"
            label="Role"
            value={newUserData.role}
            error={formErrors.role}
            onChange={(e) => {
              setNewUserData((p) => ({ ...p, role: e.target.value }));
              if (formErrors.role) setFormErrors((p) => ({ ...p, role: null }));
            }}
            options={[
              { value: ROLES.HR_MANAGER, label: 'HR Manager' },
              { value: ROLES.SUPER_ADMIN, label: 'Super Admin' },
            ]}
            required
          />
          <FormInput
            id="newUserPassword"
            name="password"
            label="Initial Account Password"
            type="password"
            placeholder="Min. 6 characters"
            value={newUserData.password}
            error={formErrors.password}
            helperText="Admin sets this once; only the user can change their password later."
            onChange={(e) => {
              setNewUserData((p) => ({ ...p, password: e.target.value }));
              if (formErrors.password) setFormErrors((p) => ({ ...p, password: null }));
            }}
            required
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
            <button type="button" className="btn btn--secondary" onClick={handleCloseModal}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary">
              Add User
            </button>
          </div>
        </form>
      </Modal>

      {/* Suspend Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(suspendTarget)}
        title="Suspend User Account?"
        message="Are you sure you want to suspend this user account? The user may lose access to the HR Portal until the account is reactivated. Please confirm that you want to proceed."
        confirmLabel="Suspend User"
        cancelLabel="Cancel"
        variant="danger"
        isLoading={isProcessing}
        onConfirm={handleConfirmSuspend}
        onClose={() => !isProcessing && setSuspendTarget(null)}
      >
        {suspendTarget && (
          <div className="confirm-dialog__user-meta">
            <div className="confirm-dialog__user-meta-row">
              <span className="confirm-dialog__user-meta-label">User:</span>
              <span className="confirm-dialog__user-meta-val">{suspendTarget.name}</span>
            </div>
            <div className="confirm-dialog__user-meta-row">
              <span className="confirm-dialog__user-meta-label">Email:</span>
              <span className="confirm-dialog__user-meta-val">{suspendTarget.email}</span>
            </div>
            <div className="confirm-dialog__user-meta-row">
              <span className="confirm-dialog__user-meta-label">Assigned Role:</span>
              <span className="confirm-dialog__user-meta-val">{suspendTarget.role}</span>
            </div>
          </div>
        )}
      </ConfirmDialog>

      {/* Reactivate Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(reactivateTarget)}
        title="Reactivate User Account?"
        message="Are you sure you want to reactivate this user account? The user will regain access to the HR Portal according to their assigned role."
        confirmLabel="Reactivate User"
        cancelLabel="Cancel"
        variant="primary"
        isLoading={isProcessing}
        onConfirm={handleConfirmReactivate}
        onClose={() => !isProcessing && setReactivateTarget(null)}
      >
        {reactivateTarget && (
          <div className="confirm-dialog__user-meta">
            <div className="confirm-dialog__user-meta-row">
              <span className="confirm-dialog__user-meta-label">User:</span>
              <span className="confirm-dialog__user-meta-val">{reactivateTarget.name}</span>
            </div>
            <div className="confirm-dialog__user-meta-row">
              <span className="confirm-dialog__user-meta-label">Email:</span>
              <span className="confirm-dialog__user-meta-val">{reactivateTarget.email}</span>
            </div>
            <div className="confirm-dialog__user-meta-row">
              <span className="confirm-dialog__user-meta-label">Assigned Role:</span>
              <span className="confirm-dialog__user-meta-val">{reactivateTarget.role}</span>
            </div>
          </div>
        )}
      </ConfirmDialog>

      {/* Role Change Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(pendingRoleChange)}
        title="Confirm Role Change?"
        message={`Are you sure you want to change this user's role from ${pendingRoleChange?.user?.role} to ${pendingRoleChange?.newRole}? This may change the user's permissions and access to HR Portal features.`}
        confirmLabel="Confirm Role Change"
        cancelLabel="Cancel"
        variant="primary"
        isLoading={isProcessing}
        onConfirm={handleConfirmRoleChange}
        onClose={() => !isProcessing && setPendingRoleChange(null)}
      >
        {pendingRoleChange && (
          <>
            <div className="confirm-dialog__user-meta">
              <div className="confirm-dialog__user-meta-row">
                <span className="confirm-dialog__user-meta-label">User:</span>
                <span className="confirm-dialog__user-meta-val">{pendingRoleChange.user.name}</span>
              </div>
              <div className="confirm-dialog__user-meta-row">
                <span className="confirm-dialog__user-meta-label">Email:</span>
                <span className="confirm-dialog__user-meta-val">{pendingRoleChange.user.email}</span>
              </div>
            </div>

            <div className="confirm-dialog__role-preview">
              <div className="confirm-dialog__role-box">
                <span className="confirm-dialog__role-label">Current Role</span>
                <Badge variant={pendingRoleChange.user.role === ROLES.SUPER_ADMIN ? 'danger' : 'info'}>
                  {pendingRoleChange.user.role}
                </Badge>
              </div>
              <span className="confirm-dialog__role-arrow">➜</span>
              <div className="confirm-dialog__role-box">
                <span className="confirm-dialog__role-label">Proposed Role</span>
                <Badge variant={pendingRoleChange.newRole === ROLES.SUPER_ADMIN ? 'danger' : 'info'}>
                  {pendingRoleChange.newRole}
                </Badge>
              </div>
            </div>

            {(pendingRoleChange.user.role === ROLES.SUPER_ADMIN || pendingRoleChange.newRole === ROLES.SUPER_ADMIN) && (
              <div className="confirm-dialog__admin-warning">
                <div className="confirm-dialog__admin-warning-icon">⚠️</div>
                <div>
                  <div className="confirm-dialog__admin-warning-title">
                    {pendingRoleChange.newRole === ROLES.SUPER_ADMIN
                      ? 'Elevated Privileges Warning'
                      : 'Privilege Revocation Warning'}
                  </div>
                  <p className="confirm-dialog__admin-warning-text">
                    {pendingRoleChange.newRole === ROLES.SUPER_ADMIN
                      ? 'Granting SUPER_ADMIN role provides unrestricted administrative access across the platform, including system settings, audit logs, and global user permissions.'
                      : 'Demoting from SUPER_ADMIN will immediately revoke top-level administrative authority and restrict access to standard HR operations.'}
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </ConfirmDialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(confirmTarget)}
        title="Remove User Account"
        message={`Are you sure you want to permanently delete user account ${confirmTarget?.email}? This action cannot be undone.`}
        confirmLabel="Delete User"
        cancelLabel="Cancel"
        variant="danger"
        isLoading={isProcessing}
        onConfirm={handleDeleteUser}
        onClose={() => !isProcessing && setConfirmTarget(null)}
      />
    </div>
  );
}
