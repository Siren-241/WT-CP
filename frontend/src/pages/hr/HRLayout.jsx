import { useAuth } from '@auth/useAuth';
import { ROLES } from '@config/roles';
import AppShell from '@components/layout/AppShell';
import { ROUTES } from '@router/routes';
import {
  LayoutDashboard,
  Users,
  Building2,
  Clock,
  ClipboardCheck,
  Fingerprint,
  CalendarDays,
  FileSpreadsheet,
  SlidersHorizontal,
} from 'lucide-react';

const HR_NAV = [
  { label: 'Dashboard',   icon: <LayoutDashboard size={18} />, to: ROUTES.DASHBOARD },
  { label: 'Employees',   icon: <Users size={18} />,           to: ROUTES.HR.EMPLOYEES },
  { label: 'Departments', icon: <Building2 size={18} />,       to: ROUTES.HR.DEPARTMENTS },
  { label: 'Shifts',      icon: <Clock size={18} />,           to: ROUTES.HR.SHIFTS },
  { label: 'Attendance Records', icon: <ClipboardCheck size={18} />, to: ROUTES.HR.ATTENDANCE },
  { label: 'Fingerprint Enrollment', icon: <Fingerprint size={18} />, to: ROUTES.HR.PASSKEYS },
  { label: 'Leaves',      icon: <CalendarDays size={18} />,    to: ROUTES.HR.LEAVES },
  { label: 'Reports & Export', icon: <FileSpreadsheet size={18} />, to: ROUTES.HR.EXPORT },
  {
    label: 'System & Killswitch',
    icon: <SlidersHorizontal size={18} />,
    to: ROUTES.ADMIN.SYSTEM_SETTINGS,
    adminOnly: true,
    children: [
      {
        label: 'System Settings & Mobile Killswitch',
        to: ROUTES.ADMIN.SYSTEM_SETTINGS,
        adminOnly: true,
      },
      {
        label: 'Security & Role Management',
        to: ROUTES.ADMIN.USER_MANAGEMENT,
        adminOnly: true,
      },
      {
        label: 'Factory Audit & Security Logs',
        to: ROUTES.ADMIN.AUDIT_LOGS,
        adminOnly: true,
      },
    ],
  },
];

export default function HRLayout() {
  const { role } = useAuth();
  const isSuperAdmin = role === ROLES.SUPER_ADMIN;

  const filteredNav = HR_NAV
    .filter(item => !item.adminOnly || isSuperAdmin)
    .map(item => ({
      ...item,
      children: item.children ? item.children.filter(c => !c.adminOnly || isSuperAdmin) : undefined,
    }));

  return <AppShell navItems={filteredNav} sidebarTitle="Factory Attendance" />;
}
