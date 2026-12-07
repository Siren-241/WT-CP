import { useLocation } from 'react-router-dom';
import { useAuth } from '@auth/useAuth';
import { useTheme } from '@context/ThemeContext';
import { Bell, Menu, Sun, Moon } from 'lucide-react';
import UserMenu from './UserMenu';
import './Navbar.css';

const ROUTE_TITLES = {
  '/dashboard':            'Plant Floor Operations Dashboard',
  '/hr/employees':         'Employee Master Management',
  '/hr/departments':       'Department Master Registry',
  '/hr/shifts':            'Shift Management & Workforce Assignment',
  '/attendance/terminal':  'Fingerprint Attendance Terminal',
  '/hr/passkeys':          'Employee Windows Hello Enrollment',
  '/hr/export':            'Attendance Log & Payroll Export',
  '/admin/settings':       'System Settings & Mobile Killswitch',
  '/admin/users':          'Security & Role Management',
  '/admin/audit':          'Factory Audit & Security Logs',
};

export default function Navbar({ onMenuToggle }) {
  const { user } = useAuth();
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();

  const currentTitle = ROUTE_TITLES[location.pathname] || 'Factory Smart Attendance';

  return (
    <header className="navbar">
      <div className="navbar__left">
        <button
          id="mobile-menu-toggle"
          className="navbar__hamburger"
          onClick={onMenuToggle}
          aria-label="Toggle sidebar"
          type="button"
        >
          <Menu size={20} />
        </button>

        <div className="navbar__title-block">
          <span className="navbar__breadcrumb">HR Portal</span>
          <span className="navbar__divider">/</span>
          <h1 className="navbar__page-title">{currentTitle}</h1>
        </div>
      </div>

      <div className="navbar__right">
        {/* Light / Dark Enterprise Theme Toggle */}
        <button
          id="theme-toggle-btn"
          className="navbar__icon-btn"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Enterprise Theme' : 'Switch to Dark Slate Theme'}
          aria-label="Toggle visual theme"
          type="button"
        >
          {theme === 'dark' ? (
            <Sun size={18} className="text-amber-400" />
          ) : (
            <Moon size={18} className="text-indigo-600" />
          )}
        </button>

        {/* Notification Bell */}
        <button
          className="navbar__icon-btn"
          title="System Notifications"
          aria-label="Notifications"
          type="button"
        >
          <Bell size={18} />
          <span className="navbar__notif-badge">3</span>
        </button>

        {/* User Profile */}
        <div className="navbar__user-wrapper">
          <UserMenu user={user} />
        </div>
      </div>
    </header>
  );
}
