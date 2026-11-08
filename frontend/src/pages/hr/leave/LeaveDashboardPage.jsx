import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CheckCircle2, Clock3, FileText, Plus, WalletCards } from 'lucide-react';
import Card from '@components/common/Card';
import StatCard from '@components/common/StatCard';
import Badge from '@components/common/Badge';
import Modal from '@components/feedback/Modal';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import { ROUTES } from '@router/routes';
import { createLeaveRequest, getEmployeeLeaveDetails, getLeavePolicy } from '@api/leaveService';
import './LeavePages.css';

const initialForm = { employeeId: '', leaveType: 'CL', startDate: '', endDate: '', duration: 'full', reason: '' };

export default function LeaveDashboardPage() {
  const { employees } = useAttendanceSystem();
  const { notify } = useNotification();
  const [form, setForm] = useState(initialForm);
  const [isOpen, setIsOpen] = useState(false);
  const policy = getLeavePolicy();
  const selectedEmployee = employees.find((employee) => employee.id === form.employeeId) || employees[0];
  const details = useMemo(() => selectedEmployee ? getEmployeeLeaveDetails(selectedEmployee) : null, [selectedEmployee]);
  const openForm = () => {
    setForm({ ...initialForm, employeeId: employees[0]?.id || '' });
    setIsOpen(true);
  };
  const submit = (event) => {
    event.preventDefault();
    try {
      createLeaveRequest(form, employees.find((employee) => employee.id === form.employeeId));
      notify.success('Leave request submitted for approval.');
      setIsOpen(false);
    } catch (error) {
      notify.error(error.message);
    }
  };
  return (
    <div className="leave-page animate-fade-in">
      <div className="leave-header">
        <div><h1 className="page-title">Leave Management</h1></div>
        <div className="leave-header__actions">
          <Link className="btn btn--secondary" to={ROUTES.HR.LEAVE_REQUESTS}><FileText size={16} /> View Requests</Link>
          <button className="btn btn--primary" onClick={openForm}><Plus size={16} /> Apply Leave</button>
        </div>
      </div>
      {details && <div className="leave-kpis">
        <StatCard title="Total Annual Allocation" value={`${details.totalAllocated} days`} icon={<WalletCards size={22} />} variant="primary" />
        <StatCard title="Paid Leaves Used" value={`${details.paidUsed} days`} icon={<CalendarDays size={22} />} variant="warning" />
        <StatCard title="Remaining Paid Balance" value={`${details.paidRemaining} days`} icon={<CheckCircle2 size={22} />} variant="success" />
        <StatCard title="Unpaid Leaves Taken" value={`${details.unpaidTaken} days`} icon={<Clock3 size={22} />} variant="danger" />
      </div>}
      <Card>
        <Card.Header><div><h2>Employee leave snapshot</h2></div>
          <select className="form-input" value={selectedEmployee?.id || ''} onChange={(event) => setForm((current) => ({ ...current, employeeId: event.target.value }))}>
            {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name} · {employee.employee_code}</option>)}
          </select>
        </Card.Header>
        <Card.Body><div className="leave-balance-grid">
          {(details?.balances || []).filter((item) => ['CL', 'SL', 'EL'].includes(item.code)).map((item) => <div className="leave-balance-card" key={item.code}>
            <div className="leave-balance-card__head"><div><div className="leave-balance-card__code">{item.code === 'EL' ? 'EL/PL' : item.code}</div><div className="leave-balance-card__name">{item.name}</div></div><Badge variant="success">Paid</Badge></div>
            <div className="leave-balance-card__number">{item.remaining} days remaining</div>
            <div className="leave-balance-card__meta"><div><span>Allocated</span><strong>{item.allocated}</strong></div><div><span>Used</span><strong>{item.used}</strong></div><div><span>Pending</span><strong>{item.pending}</strong></div></div>
          </div>)}
        </div></Card.Body>
      </Card>
      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="Submit Leave Request" size="md" footer={<><button className="btn btn--secondary" onClick={() => setIsOpen(false)}>Cancel</button><button className="btn btn--primary" type="submit" form="leave-request-form">Submit Request</button></>}>
        <form id="leave-request-form" onSubmit={submit} className="leave-form-grid">
          <label>Employee<select className="form-input" required value={form.employeeId} onChange={(event) => setForm({ ...form, employeeId: event.target.value })}>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></label>
          <label>Leave type<select className="form-input" value={form.leaveType} onChange={(event) => setForm({ ...form, leaveType: event.target.value })}>{policy.types.map((type) => <option key={type.code} value={type.code}>{type.code} — {type.name}</option>)}</select></label>
          <label>Start date<input className="form-input" type="date" required value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} /></label>
          <label>End date<input className="form-input" type="date" required value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} /></label>
          <label>Duration<select className="form-input" value={form.duration} onChange={(event) => setForm({ ...form, duration: event.target.value })}><option value="full">Full day</option><option value="half">Half day</option></select></label>
          <label className="full">Reason<textarea className="form-input" required rows="3" value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} /></label>
        </form>
      </Modal>
    </div>
  );
}
