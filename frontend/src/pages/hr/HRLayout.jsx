import { useAuth } from '@auth/useAuth';
import { ROLES } from '@config/roles';
import AppShell from '@components/layout/AppShell';
import { ROUTES } from '@router/routes';
import {
  LayoutDashboard,
  Users,
  Building2,
  Clock,
  CalendarDays,
  FileSpreadsheet,
  SlidersHorizontal,
} from 'lucide-react';

const HR_NAV = [
  { label: 'Dashboard',   icon: <LayoutDashboard size={18} />, to: ROUTES.DASHBOARD },
  { label: 'Employees',   icon: <Users size={18} />,           to: ROUTES.HR.EMPLOYEES },
  { label: 'Departments', icon: <Building2 size={18} />,       to: ROUTES.HR.DEPARTMENTS },
  { label: 'Shifts',      icon: <Clock size={18} />,           to: ROUTES.HR.SHIFTS },
  { label: 'Calendar',    icon: <CalendarDays size={18} />,    to: ROUTES.HR.SHIFT_CALENDAR },
  { label: 'Reports & Export', icon: <FileSpreadsheet size={18} />, to: ROUTES.HR.EXPORT },
  { label: 'System & Killswitch', icon: <SlidersHorizontal size={18} />, to: ROUTES.ADMIN.SYSTEM_SETTINGS, adminOnly: true },
];

export default function HRLayout() {
  const { role } = useAuth();
  const isSuperAdmin = role === ROLES.SUPER_ADMIN;

  const filteredNav = HR_NAV.filter(item => !item.adminOnly || isSuperAdmin);

  return <AppShell navItems={filteredNav} sidebarTitle="Factory Attendance" />;
}
