import { useAuth } from '@auth/useAuth';
import { ROLES } from '@config/roles';
import AppShell from '@components/layout/AppShell';
import { ROUTES } from '@router/routes';
import {
  LayoutDashboard,
  Users,
  Building2,
  Clock,
  FileSpreadsheet,
  SlidersHorizontal,
  CalendarDays,
} from 'lucide-react';

const HR_NAV = [
  { label: 'Dashboard',   icon: <LayoutDashboard size={18} />, to: ROUTES.DASHBOARD },
  { label: 'Employees',   icon: <Users size={18} />,           to: ROUTES.HR.EMPLOYEES },
  { label: 'Departments', icon: <Building2 size={18} />,       to: ROUTES.HR.DEPARTMENTS },
  { label: 'Shifts',      icon: <Clock size={18} />,           to: ROUTES.HR.SHIFTS },
  { label: 'Reports & Export', icon: <FileSpreadsheet size={18} />, to: ROUTES.HR.EXPORT },
  { label: 'Leave Management', icon: <CalendarDays size={18} />, to: ROUTES.HR.LEAVE, children: [
    { label: 'Leave Dashboard', to: ROUTES.HR.LEAVE },
    { label: 'Leave Requests', to: ROUTES.HR.LEAVE_REQUESTS },
    { label: 'Leave Policy Settings', to: ROUTES.HR.LEAVE_POLICY, adminOnly: true },
  ] },
  {
    label: 'System & Killswitch',
    icon: <SlidersHorizontal size={18} />,
    to: ROUTES.ADMIN.SYSTEM_SETTINGS,
    adminOnly: true,
    children: [
      {
        label: 'System Settings & Mobile Killswitch',
        to: ROUTES.ADMIN.SYSTEM_SETTINGS,
      },
      {
        label: 'Security & Role Management',
        to: ROUTES.ADMIN.USER_MANAGEMENT,
      },
      {
        label: 'Factory Audit & Security Logs',
        to: ROUTES.ADMIN.AUDIT_LOGS,
      },
    ],
  },
];

export default function HRLayout() {
  const { role } = useAuth();
  const isSuperAdmin = role === ROLES.SUPER_ADMIN;

  const filteredNav = HR_NAV
    .filter(item => !item.adminOnly || isSuperAdmin)
    .map(item => item.children
      ? { ...item, children: item.children.filter(child => !child.adminOnly || isSuperAdmin) }
      : item);

  return <AppShell navItems={filteredNav} sidebarTitle="Factory Attendance" />;
}
