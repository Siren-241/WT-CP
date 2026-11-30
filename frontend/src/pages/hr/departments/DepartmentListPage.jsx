import { useMemo, useState } from 'react';
import { ROLES } from '@config/roles';
import { useAuth } from '@auth/useAuth';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import { generateDepartmentCode } from '@config/factoryConfig';
import Card from '@components/common/Card';
import Badge from '@components/common/Badge';
import Modal from '@components/feedback/Modal';
import ConfirmDialog from '@components/feedback/ConfirmDialog';
import {
  Smartphone,
  Plus,
  Pencil,
  Trash2,
} from 'lucide-react';
import './DepartmentListPage.css';

export default function DepartmentListPage() {
  const { role } = useAuth();
  const isSuperAdmin = role === ROLES.SUPER_ADMIN;
  const { notify } = useNotification();
  const {
    departments,
    toggleDeptMobileAccess,
    addDepartment,
    updateDepartment,
    deleteDepartment,
  } = useAttendanceSystem();

  // Mobile attendance toggle confirm target
  const [toggleConfirmTarget, setToggleConfirmTarget] = useState(null); // { code, name, action: 'disable' | 'enable' }

  // Delete department confirm target
  const [deleteTarget, setDeleteTarget] = useState(null); // dept object

  // Add / Edit Department Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' | 'edit'
  const [editingDept, setEditingDept] = useState(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [formErrors, setFormErrors] = useState({});

  const generatedCode = useMemo(() => {
    if (modalMode === 'edit' && editingDept) return editingDept.department_code;
    if (!form.name.trim()) return '—';
    return generateDepartmentCode(form.name, departments);
  }, [departments, editingDept, form.name, modalMode]);

  const handleRequestToggle = (code, name, isCurrentlyAllowed) => {
    setToggleConfirmTarget({
      code,
      name,
      action: isCurrentlyAllowed ? 'disable' : 'enable',
    });
  };

  const handleConfirmToggle = () => {
    if (!toggleConfirmTarget) return;
    toggleDeptMobileAccess(toggleConfirmTarget.code);
    if (toggleConfirmTarget.action === 'disable') {
      notify.success('Mobile attendance disabled successfully.');
    } else {
      notify.success('Mobile attendance enabled successfully.');
    }
    setToggleConfirmTarget(null);
  };

  const handleOpenAdd = () => {
    setModalMode('add');
    setEditingDept(null);
    setForm({ name: '', description: '' });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleOpenEdit = (dept) => {
    setModalMode('edit');
    setEditingDept(dept);
    setForm({
      name: dept.name || '',
      description: dept.description || '',
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingDept(null);
    setForm({ name: '', description: '' });
    setFormErrors({});
  };

  const handleSaveDepartment = (e) => {
    e.preventDefault();
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setFormErrors({ name: 'Department Name is required' });
      return;
    }

    if (modalMode === 'add') {
      const created = addDepartment({
        name: trimmedName,
        description: form.description.trim(),
      });
      notify.success(`Department "${created.name}" created successfully.`);
    } else if (modalMode === 'edit' && editingDept) {
      updateDepartment(editingDept.department_code || editingDept.id, {
        name: trimmedName,
        description: form.description.trim(),
      });
      notify.success(`Department "${trimmedName}" updated successfully.`);
    }

    handleCloseModal();
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    deleteDepartment(deleteTarget.department_code || deleteTarget.id);
    notify.info(`Department "${deleteTarget.name}" deleted.`);
    setDeleteTarget(null);
  };

  return (
    <div className="dept-page animate-fade-in">
      <div className="dept-page__header">
        <h1 className="page-title">Department Master Registry</h1>

        <button
          type="button"
          className="btn btn--primary"
          onClick={handleOpenAdd}
        >
          <Plus size={16} /> Add Department
        </button>
      </div>

      <Card padding="none">
        <div className="table-responsive">
          <table className="dt">
            <thead className="dt__head">
              <tr>
                <th className="dt__th">Department Code</th>
                <th className="dt__th">Department Name</th>
                <th className="dt__th">Workforce</th>
                <th className="dt__th">Mobile Attendance</th>
                {isSuperAdmin && <th className="dt__th">Authorization Toggle</th>}
                <th className="dt__th" style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {departments.length === 0 ? (
                <tr>
                  <td colSpan={isSuperAdmin ? 6 : 5} className="dt__empty">
                    No departments found in the registry. Click &quot;+ Add Department&quot; to create one.
                  </td>
                </tr>
              ) : (
                departments.map((dept) => (
                  <tr key={dept.id || dept.department_code} className="dt__row">
                    <td className="dt__td">
                      <code className="dept-code-pill font-mono font-bold text-indigo">
                        {dept.department_code || '—'}
                      </code>
                    </td>
                    <td className="dt__td">
                      <span className="dept-name-text">
                        {dept.name || '—'}
                      </span>
                    </td>
                    <td className="dt__td font-mono" style={{ fontWeight: 600 }}>
                      <Badge variant="neutral">
                        {dept.employeeCount !== undefined ? `${dept.employeeCount} workers` : '0 workers'}
                      </Badge>
                    </td>
                    <td className="dt__td">
                      {dept.allow_mobile_punch ? (
                        <span className="mobile-badge mobile-badge--allowed">
                          <Smartphone size={13} /> Mobile Enabled
                        </span>
                      ) : (
                        <span className="mobile-badge mobile-badge--enforced">
                          Punch-In Only
                        </span>
                      )}
                    </td>
                    {isSuperAdmin && (
                      <td className="dt__td">
                        <button
                          type="button"
                          className={`btn btn--sm ${dept.allow_mobile_punch ? 'btn--secondary' : 'btn--primary'}`}
                          onClick={() => handleRequestToggle(dept.department_code, dept.name, dept.allow_mobile_punch)}
                          title={dept.allow_mobile_punch ? 'Disable Mobile Access for this Department' : 'Enable Mobile Access for this Department'}
                        >
                          {dept.allow_mobile_punch ? 'Disable Mobile' : 'Enable Mobile'}
                        </button>
                      </td>
                    )}
                    <td className="dt__td" style={{ textAlign: 'right' }}>
                      <div className="dept-row-actions">
                        <button
                          type="button"
                          className="btn-icon-action"
                          title={`Edit ${dept.name}`}
                          onClick={() => handleOpenEdit(dept)}
                          aria-label={`Edit ${dept.name}`}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon-danger"
                          title={`Delete ${dept.name}`}
                          onClick={() => setDeleteTarget(dept)}
                          aria-label={`Delete ${dept.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add / Edit Department Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={modalMode === 'add' ? 'Add Department' : 'Edit Department'}
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleCloseModal}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="dept-modal-form"
              className="btn btn--primary"
            >
              Save Department
            </button>
          </>
        }
      >
        <form
          id="dept-modal-form"
          onSubmit={handleSaveDepartment}
          className="modal-dept-form"
          noValidate
        >
          <div className="dept-form-group">
            <label className="form-label" htmlFor="dept-name-input">
              Department Name <span className="text-rose">*</span>
            </label>
            <input
              id="dept-name-input"
              type="text"
              name="name"
              className={`form-input ${formErrors.name ? 'form-input--error' : ''}`}
              placeholder="e.g. Logistics & Supply Chain"
              value={form.name}
              onChange={(e) => {
                setForm({ ...form, name: e.target.value });
                if (formErrors.name) setFormErrors({ ...formErrors, name: '' });
              }}
              autoFocus
            />
            {formErrors.name && (
              <span className="form-error">{formErrors.name}</span>
            )}
          </div>

          <div className="dept-form-group">
            <label className="form-label" htmlFor="dept-code-preview">
              Department Code
            </label>
            <input
              id="dept-code-preview"
              className="form-input font-mono"
              value={generatedCode}
              readOnly
              aria-readonly="true"
            />
            <span className="form-help-text">
              Generated automatically from the department name.
            </span>
          </div>

          <div className="dept-form-group">
            <label className="form-label" htmlFor="dept-description-input">
              Department Description <span className="text-muted">(Optional)</span>
            </label>
            <textarea
              id="dept-description-input"
              name="description"
              className="form-input form-textarea"
              placeholder="Enter brief description of operations, responsibilities, or plant sector"
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </div>
        </form>
      </Modal>

      {/* Confirmation Dialog for Mobile Attendance Toggle */}
      <ConfirmDialog
        isOpen={Boolean(toggleConfirmTarget)}
        onClose={() => setToggleConfirmTarget(null)}
        onConfirm={handleConfirmToggle}
        title={
          toggleConfirmTarget?.action === 'disable'
            ? 'Disable Mobile Attendance?'
            : 'Enable Mobile Attendance?'
        }
        message={
          toggleConfirmTarget?.action === 'disable'
            ? 'Are you sure you want to disable mobile attendance for this department? Employees in this department will no longer be able to use mobile-based attendance. They will need to use the available approved attendance method instead.'
            : 'Are you sure you want to enable mobile attendance for this department? Employees in this department will be authorized to clock in using mobile-based attendance within the approved geofence area.'
        }
        confirmLabel={
          toggleConfirmTarget?.action === 'disable' ? 'Disable Mobile' : 'Enable Mobile'
        }
        danger={toggleConfirmTarget?.action === 'disable'}
      />

      {/* Confirmation Dialog for Delete Department */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Department?"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}" (${deleteTarget.department_code})? This will remove the department from the registry.`
            : ''
        }
        confirmLabel="Delete Department"
        danger
      />
    </div>
  );
}
