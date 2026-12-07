import AppShell from '@components/layout/AppShell';
import { ROUTES } from '@router/routes';
import {
  LayoutDashboard,
  Users,
  Building2,
  Clock,
  Fingerprint,
  CalendarDays,
  FileSpreadsheet,
  SlidersHorizontal,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';

const ADMIN_NAV = [
  { label: 'Dashboard',        icon: <LayoutDashboard size={18} />, to: ROUTES.DASHBOARD },
  { label: 'Employees',        icon: <Users size={18} />,           to: ROUTES.HR.EMPLOYEES },
  { label: 'Departments',      icon: <Building2 size={18} />,       to: ROUTES.HR.DEPARTMENTS },
  { label: 'Shifts',           icon: <Clock size={18} />,           to: ROUTES.HR.SHIFTS },
  { label: 'Fingerprint Enrollment', icon: <Fingerprint size={18} />, to: ROUTES.HR.PASSKEYS },
  { label: 'Leaves',           icon: <CalendarDays size={18} />,    to: ROUTES.HR.LEAVES },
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

export default function AdminLayout() {
  return <AppShell navItems={ADMIN_NAV} sidebarTitle="Factory Admin" />;
}
