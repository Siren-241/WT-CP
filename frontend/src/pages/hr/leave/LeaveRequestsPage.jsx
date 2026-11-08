import { useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import Card from '@components/common/Card';
import Badge from '@components/common/Badge';
import Modal from '@components/feedback/Modal';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import { getLeavePolicy, getLeaveRequests, updateLeaveRequest } from '@api/leaveService';
import './LeavePages.css';

const statusVariant = { Pending: 'warning', Approved: 'success', Rejected: 'danger', Cancelled: 'default' };

export default function LeaveRequestsPage() {
  const { departments } = useAttendanceSystem();
  const { notify } = useNotification();
  const [requests, setRequests] = useState(getLeaveRequests());
  const [filters, setFilters] = useState({ search: '', department: '', type: '', status: '' });
  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState('');
  const policy = getLeavePolicy();
  const filtered = useMemo(() => requests.filter((request) =>
    (!filters.search || request.employeeName.toLowerCase().includes(filters.search.toLowerCase())) &&
    (!filters.department || request.department === filters.department) &&
    (!filters.type || request.leaveType === filters.type) &&
    (!filters.status || request.status === filters.status)
  ), [requests, filters]);
  const decide = (status) => {
    try {
      updateLeaveRequest(selected.id, status, remarks);
      setRequests(getLeaveRequests());
      setSelected(null);
      setRemarks('');
      notify.success(`Request ${status.toLowerCase()}.`);
    } catch (error) { notify.error(error.message); }
  };
  return <div className="leave-page animate-fade-in">
    <div className="leave-header"><div><h1 className="page-title">Leave Requests</h1></div></div>
    <Card>
      <div className="leave-toolbar">
        <input className="form-input" placeholder="Search employee..." value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} />
        <select className="form-input" value={filters.department} onChange={(event) => setFilters({ ...filters, department: event.target.value })}><option value="">All departments</option>{departments.map((department) => <option key={department.id} value={department.department_code}>{department.name}</option>)}</select>
        <select className="form-input" value={filters.type} onChange={(event) => setFilters({ ...filters, type: event.target.value })}><option value="">All leave types</option>{policy.types.map((type) => <option key={type.code} value={type.code}>{type.code}</option>)}</select>
        <select className="form-input" value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">All statuses</option>{['Pending', 'Approved', 'Rejected', 'Cancelled'].map((status) => <option key={status}>{status}</option>)}</select>
      </div>
      <div className="leave-table-wrap"><table className="leave-table"><thead><tr><th>Employee</th><th>Type</th><th>Dates</th><th>Days</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {filtered.length === 0 ? <tr><td colSpan="6">No leave requests match the current filters.</td></tr> : filtered.map((request) => <tr key={request.id}><td><strong>{request.employeeName}</strong><br /><span className="leave-policy-note">{request.department}</span></td><td>{request.leaveType} — {request.leaveTypeName}</td><td>{request.startDate} to {request.endDate}</td><td>{request.days}</td><td><Badge variant={statusVariant[request.status]}>{request.status}</Badge></td><td><button className="btn btn--outline btn--sm" onClick={() => { setSelected(request); setRemarks(request.approvalRemarks || ''); }}>Review</button></td></tr>)}
      </tbody></table></div>
    </Card>
    <Modal isOpen={Boolean(selected)} onClose={() => setSelected(null)} title="Review Leave Request" size="md" footer={selected?.status === 'Pending' ? <><button className="btn btn--secondary" onClick={() => setSelected(null)}>Cancel</button><button className="btn btn--danger" onClick={() => decide('Rejected')}><X size={15} /> Reject</button><button className="btn btn--primary" onClick={() => decide('Approved')}><Check size={15} /> Approve</button></> : <button className="btn btn--secondary" onClick={() => setSelected(null)}>Close</button>}>
      {selected && <div className="leave-form-grid"><p className="full"><strong>{selected.employeeName}</strong> requested <strong>{selected.days} day(s)</strong> of {selected.leaveTypeName} from {selected.startDate} to {selected.endDate}.</p><p className="full"><strong>Reason:</strong> {selected.reason}</p><label className="full">Approval remarks<textarea className="form-input" rows="3" value={remarks} onChange={(event) => setRemarks(event.target.value)} /></label></div>}
    </Modal>
  </div>;
}
