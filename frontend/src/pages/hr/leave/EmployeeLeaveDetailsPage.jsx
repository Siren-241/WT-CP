import { useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import Card from '@components/common/Card';
import Badge from '@components/common/Badge';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { getEmployeeLeaveDetails } from '@api/leaveService';
import { ROUTES } from '@router/routes';
import './LeavePages.css';

export default function EmployeeLeaveDetailsPage() {
  const { id } = useParams();
  const { employees } = useAttendanceSystem();
  const employee = employees.find((item) => item.id === id);
  const details = useMemo(() => employee ? getEmployeeLeaveDetails(employee) : null, [employee]);
  if (!employee || !details) return <Card><h1 className="page-title">Employee not found</h1></Card>;
  return <div className="leave-page animate-fade-in"><div className="leave-header"><div><Link to={ROUTES.HR.EMPLOYEES}>← Employee registry</Link><h1 className="page-title">{employee.name} · Leave Balance</h1><p className="page-subtitle">{employee.employee_code} · {employee.department_code}</p></div></div>
    <div className="leave-detail-summary"><div><span>Total allocated</span><strong>{details.totalAllocated}</strong></div><div><span>Paid used</span><strong>{details.paidUsed}</strong></div><div><span>Paid remaining</span><strong>{details.paidRemaining}</strong></div><div><span>Unpaid taken</span><strong>{details.unpaidTaken}</strong></div></div>
    <Card><h2>Leave year {details.year}</h2><div className="leave-table-wrap"><table className="leave-table"><thead><tr><th>Leave type</th><th>Allocated</th><th>Used</th><th>Pending</th><th>Remaining</th><th>Classification</th></tr></thead><tbody>{details.balances.map((item) => <tr key={item.code}><td><strong>{item.code}</strong> — {item.name}</td><td>{item.allocated}</td><td>{item.used}</td><td>{item.pending}</td><td>{item.remaining ?? '—'}</td><td><Badge variant={item.paid ? 'success' : 'danger'}>{item.paid ? 'Paid' : 'Unpaid'}</Badge></td></tr>)}</tbody></table></div></Card>
    <Card><h2>Employee leave history</h2><div className="leave-table-wrap"><table className="leave-table"><thead><tr><th>Type</th><th>Dates</th><th>Days</th><th>Status</th><th>Remarks</th></tr></thead><tbody>{details.requests.length ? details.requests.map((request) => <tr key={request.id}><td>{request.leaveTypeName}</td><td>{request.startDate} to {request.endDate}</td><td>{request.days}</td><td><Badge variant={request.status === 'Approved' ? 'success' : request.status === 'Rejected' ? 'danger' : 'warning'}>{request.status}</Badge></td><td>{request.approvalRemarks || '—'}</td></tr>) : <tr><td colSpan="5">No leave transactions recorded for this leave year.</td></tr>}</tbody></table></div></Card>
  </div>;
}
