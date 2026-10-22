import { useLocation } from 'react-router-dom';
import { useAuth } from '@auth/useAuth';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useTheme } from '@context/ThemeContext';
import { Radio, Smartphone, ShieldAlert, Bell, Menu, Sun, Moon } from 'lucide-react';
import UserMenu from './UserMenu';
import './Navbar.css';

const ROUTE_TITLES = {
  '/dashboard':            'Plant Floor Operations Dashboard',
  '/hr/employees':         'Employee Master Management',
  '/hr/departments':       'Department & Mobile Access Config',
  '/hr/shifts':            'Shift Configuration & Overtime Rules',
  '/hr/shifts/calendar':   'Monthly Shift Schedule Grid',
  '/hr/export':            'Attendance Log & Payroll Export',
  '/admin/settings':       'System Settings & Mobile Killswitch',
  '/admin/users':          'Security & Role Management',
  '/admin/audit':          'Factory Audit & Security Logs',
};

export default function Navbar({ onMenuToggle }) {
  const { user } = useAuth();
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { mobileKillswitchActive, hardwareOnline } = useAttendanceSystem();

  const currentTitle = ROUTE_TITLES[location.pathname] || 'Factory Smart Attendance';

  return (
    <header className="navbar">
      <div className="navbar__left">
        <button
          id="mobile-menu-toggle"
          className="navbar__hamburger"
          onClick={onMenuToggle}
          aria-label="Toggle sidebar"
        >
          <Menu size={20} />
        </button>

        <div className="navbar__title-block">
          <span className="navbar__breadcrumb">Plant Portal</span>
          <span className="navbar__divider">/</span>
          <h1 className="navbar__page-title">{currentTitle}</h1>
        </div>
      </div>

      <div className="navbar__right">
        {/* Hardware Status Indicator */}
        <div className="status-pill status-pill--hardware" title="Hardware RFID and Biometric Turnstiles Status">
          <span className={`status-dot ${hardwareOnline ? 'status-dot--online' : 'status-dot--offline'}`} />
          <Radio size={14} className="status-pill__icon" />
          <span className="status-pill__label">Hardware: {hardwareOnline ? 'Online' : 'Offline'}</span>
        </div>

        {/* Mobile Killswitch Indicator */}
        <div
          className={`status-pill ${
            mobileKillswitchActive ? 'status-pill--killswitch' : 'status-pill--mobile'
          }`}
          title={
            mobileKillswitchActive
              ? 'Killswitch Active: Worker mobile clock-ins are globally rejected'
              : 'Mobile GPS Attendance is active within geofence radius'
          }
        >
          {mobileKillswitchActive ? (
            <>
              <ShieldAlert size={14} className="status-pill__icon animate-pulse" />
              <span className="status-pill__label">Mobile: BLOCKED</span>
            </>
          ) : (
            <>
              <Smartphone size={14} className="status-pill__icon" />
              <span className="status-pill__label">Mobile: Active</span>
            </>
          )}
        </div>

        {/* Light / Dark Enterprise Theme Toggle */}
        <button
          id="theme-toggle-btn"
          className="navbar__icon-btn"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Enterprise Theme' : 'Switch to Dark Slate Theme'}
          aria-label="Toggle visual theme"
        >
          {theme === 'dark' ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} className="text-indigo-600" />}
        </button>

        {/* Notification Bell */}
        <button className="navbar__icon-btn" title="System Notifications" aria-label="Notifications">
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
