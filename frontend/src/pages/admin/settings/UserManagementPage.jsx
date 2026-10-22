import { useState } from 'react';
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

const INITIAL_USERS = [
  { id: 'usr-1', name: 'Alex Johnson', email: 'alex.admin@enterprise.internal', role: ROLES.SUPER_ADMIN, status: 'ACTIVE', lastLogin: '2026-10-20 10:14' },
  { id: 'usr-2', name: 'Sarah Miller', email: 'sarah.hr@enterprise.internal', role: ROLES.HR_MANAGER, status: 'ACTIVE', lastLogin: '2026-10-20 08:32' },
  { id: 'usr-3', name: 'David Chen', email: 'david.hr@enterprise.internal', role: ROLES.HR_MANAGER, status: 'ACTIVE', lastLogin: '2026-10-19 16:45' },
  { id: 'usr-4', name: 'Elena Rostova', email: 'elena.admin@enterprise.internal', role: ROLES.SUPER_ADMIN, status: 'ACTIVE', lastLogin: '2026-10-18 11:20' },
  { id: 'usr-5', name: 'Marcus Brody', email: 'marcus.inactive@enterprise.internal', role: ROLES.HR_MANAGER, status: 'SUSPENDED', lastLogin: '2026-09-14 14:02' },
];

export default function UserManagementPage() {
  const { notify } = useNotification();
  const [users, setUsers] = useState(INITIAL_USERS);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  // Invite modal state
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [newUserData, setNewUserData] = useState({ name: '', email: '', role: ROLES.HR_MANAGER });

  // Delete/Suspend confirmation
  const [confirmTarget, setConfirmTarget] = useState(null);

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());
    const matchesRole = roleFilter ? u.role === roleFilter : true;
    return matchesSearch && matchesRole;
  });

  const handleRoleChange = (userId, newRole) => {
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
    );
    notify.success('User access role updated successfully');
  };

  const handleToggleStatus = (user) => {
    const nextStatus = user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    setUsers((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, status: nextStatus } : u))
    );
    notify.info(`User account marked as ${nextStatus.toLowerCase()}`);
  };

  const handleCreateUser = (e) => {
    e.preventDefault();
    if (!newUserData.name || !newUserData.email) {
      notify.error('Please fill in all required user fields');
      return;
    }
    const created = {
      id: `usr-${Date.now()}`,
      name: newUserData.name,
      email: newUserData.email,
      role: newUserData.role,
      status: 'ACTIVE',
      lastLogin: 'Never',
    };
    setUsers((prev) => [created, ...prev]);
    setInviteModalOpen(false);
    setNewUserData({ name: '', email: '', role: ROLES.HR_MANAGER });
    notify.success(`Invitation successfully sent to ${created.email}`);
  };

  const handleDeleteUser = () => {
    if (!confirmTarget) return;
    setUsers((prev) => prev.filter((u) => u.id !== confirmTarget.id));
    setConfirmTarget(null);
    notify.success('User account removed permanently');
  };

  const columns = [
    {
      key: 'name',
      label: 'User',
      render: (val, row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          <Avatar name={val} size="sm" />
          <div>
            <div style={{ fontWeight: 'var(--font-medium)' }}>{val}</div>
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
          onChange={(e) => handleRoleChange(row.id, e.target.value)}
          style={{ padding: '4px 8px', fontSize: 'var(--text-xs)', width: 'auto' }}
        >
          <option value={ROLES.HR_MANAGER}>HR_MANAGER</option>
          <option value={ROLES.SUPER_ADMIN}>SUPER_ADMIN</option>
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
          <button
            className="btn btn--ghost btn--sm"
            onClick={() => handleToggleStatus(row)}
            title={row.status === 'ACTIVE' ? 'Suspend Account' : 'Reactivate Account'}
          >
            {row.status === 'ACTIVE' ? '⏸ Suspend' : '▶ Reactivate'}
          </button>
          <button
            className="btn btn--danger btn--sm"
            onClick={() => setConfirmTarget(row)}
            title="Delete Account"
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
        <button className="btn btn--primary" onClick={() => setInviteModalOpen(true)}>
          + Invite User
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
          style={{ maxWidth: '200px' }}
        >
          <option value="">All Roles</option>
          <option value={ROLES.SUPER_ADMIN}>Super Admins</option>
          <option value={ROLES.HR_MANAGER}>HR Managers</option>
        </select>
      </div>

      <Card padding="none">
        <DataTable
          columns={columns}
          data={filteredUsers}
          emptyMessage="No matching system users found."
        />
      </Card>

      {/* Invite Modal */}
      <Modal
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title="Invite New System User"
      >
        <form onSubmit={handleCreateUser} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <FormInput
            id="newUserName"
            name="name"
            label="Full Name"
            placeholder="e.g. Jane Doe"
            value={newUserData.name}
            onChange={(e) => setNewUserData((p) => ({ ...p, name: e.target.value }))}
            required
          />
          <FormInput
            id="newUserEmail"
            name="email"
            label="Corporate Email"
            type="email"
            placeholder="jane@enterprise.internal"
            value={newUserData.email}
            onChange={(e) => setNewUserData((p) => ({ ...p, email: e.target.value }))}
            required
          />
          <FormSelect
            id="newUserRole"
            name="role"
            label="Portal Role"
            value={newUserData.role}
            onChange={(e) => setNewUserData((p) => ({ ...p, role: e.target.value }))}
          >
            <option value={ROLES.HR_MANAGER}>HR_MANAGER (Employees, Shifts, Departments)</option>
            <option value={ROLES.SUPER_ADMIN}>SUPER_ADMIN (Full Platform Access)</option>
          </FormSelect>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
            <button type="button" className="btn btn--secondary" onClick={() => setInviteModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary">
              Send Invitation
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(confirmTarget)}
        title="Remove User Account"
        message={`Are you sure you want to permanently delete user account ${confirmTarget?.email}? This action cannot be undone.`}
        confirmLabel="Delete User"
        variant="danger"
        onConfirm={handleDeleteUser}
        onClose={() => setConfirmTarget(null)}
      />
    </div>
  );
}
