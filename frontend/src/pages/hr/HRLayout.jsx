import AppShell from '@components/layout/AppShell';
import { ROUTES } from '@router/routes';
import {
  LayoutDashboard,
  Users,
  Building2,
  Clock,
  FileSpreadsheet,
} from 'lucide-react';

const HR_NAV = [
  { label: 'Dashboard',   icon: <LayoutDashboard size={18} />, to: ROUTES.DASHBOARD },
  { label: 'Employees',   icon: <Users size={18} />,           to: ROUTES.HR.EMPLOYEES },
  { label: 'Departments', icon: <Building2 size={18} />,       to: ROUTES.HR.DEPARTMENTS },
  { label: 'Shifts',      icon: <Clock size={18} />,           to: ROUTES.HR.SHIFTS },
  { label: 'Attendance & Leave', icon: <FileSpreadsheet size={18} />, to: ROUTES.HR.EXPORT },
];

export default function HRLayout() {
  return <AppShell navItems={HR_NAV} sidebarTitle="Factory Attendance" />;
}
