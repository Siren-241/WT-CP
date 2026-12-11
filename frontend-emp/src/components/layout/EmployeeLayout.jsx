import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowSquareOut,
  ClockCountdown,
  CalendarCheck,
  CalendarBlank,
  CurrencyInr,
  UserCircle,
  SidebarSimple,
  List,
  CaretDown,
  Key,
  SignOut,
  Factory,
  WifiHigh,
  WifiSlash,
} from '@phosphor-icons/react';
import { ENV } from '@config/env';
import { HR_PORTAL_ROLES } from '@config/roles';
import { ROUTES } from '@router/routes';
import { useAuth } from '@auth/useAuth';
import { useClickOutside } from '@hooks/useClickOutside';
import { cn } from '@utils/classNames';
import Badge from '@components/Badge';
import Button from '@components/Button';
import ChangePasswordModal from '@components/ChangePasswordModal';
import './EmployeeLayout.css';

const NAV_ITEMS = [
  { label: 'Dashboard & Check-In', to: ROUTES.EMPLOYEE.DASHBOARD, icon: ClockCountdown },
  { label: 'Past Attendance', to: ROUTES.EMPLOYEE.ATTENDANCE, icon: CalendarCheck },
  { label: 'Leaves & Holidays', to: ROUTES.EMPLOYEE.LEAVES, icon: CalendarBlank },
  { label: 'Salary Summary', to: ROUTES.EMPLOYEE.SALARY, icon: CurrencyInr },
  { label: 'My Profile', to: ROUTES.EMPLOYEE.PROFILE, icon: UserCircle },
];

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function EmployeeLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const menuRef = useRef(null);

  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('emp_sidebar_collapsed') === 'true'
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);

  useClickOutside(menuRef, () => setMenuOpen(false), menuOpen);

  useEffect(() => {
    setDrawerOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setDrawerOpen(false);
      }
    }
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  function toggleDesktopCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('emp_sidebar_collapsed', String(next));
      return next;
    });
  }

  async function handleLogout() {
    await logout();
    navigate(ROUTES.LOGIN, { replace: true });
  }

  return (
    <div
      className={cn(
        'app-shell',
        collapsed && 'app-shell--collapsed',
        drawerOpen && 'app-shell--drawer-open'
      )}
    >
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      {drawerOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className="app-shell__sidebar" aria-label="Employee navigation">
        <div className="sidebar__brand">
          {!collapsed && (
            <div className="sidebar__logo">
              <span className="sidebar__mark" aria-hidden="true">
                <Factory size={18} weight="bold" />
              </span>
              <span className="sidebar__title">Employee Portal</span>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="sidebar__collapse-desktop"
            onClick={toggleDesktopCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <SidebarSimple size={18} />
          </Button>
        </div>

        <nav className="sidebar__nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn('sidebar__link', isActive && 'sidebar__link--active')
                }
              >
                <Icon size={20} aria-hidden="true" />
                {!collapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar__footer">
          {!collapsed ? (
            <span className="mono">{user?.employeeCode || 'EMPLOYEE'}</span>
          ) : (
            <span className="mono" title={user?.employeeCode}>
              ID
            </span>
          )}
        </div>
      </aside>

      <div className="app-shell__body">
        <header className="app-shell__topbar">
          <div className="topbar__left">
            <Button
              variant="secondary"
              size="icon"
              className="topbar__mobile-toggle"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={drawerOpen}
            >
              <List size={20} />
            </Button>

            <div className="topbar__context">
              {user?.employeeCode && (
                <Badge tone="neutral">
                  <span className="mono">{user.employeeCode}</span>
                </Badge>
              )}
              <Badge
                tone={isOnline ? 'success' : 'warning'}
                icon={isOnline ? <WifiHigh size={13} /> : <WifiSlash size={13} />}
              >
                {isOnline ? 'Online' : 'Offline'}
              </Badge>
            </div>
          </div>

          <div className="topbar__right">
            <div className="user-menu" ref={menuRef}>
              <button
                type="button"
                className="user-menu__trigger"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
              >
                <span className="user-menu__avatar" aria-hidden="true">
                  {getInitials(user?.name)}
                </span>
                <span className="user-menu__meta">
                  <span className="user-menu__name">{user?.name || 'Employee'}</span>
                  <span className="user-menu__role">{user?.role || 'EMPLOYEE'}</span>
                </span>
                <CaretDown size={14} aria-hidden="true" />
              </button>

              {menuOpen && (
                <div className="user-menu__popover" role="menu">
                  <div className="user-menu__header">
                    <div className="user-menu__header-name">{user?.name}</div>
                    <div className="user-menu__header-email">
                      {user?.email || user?.employeeCode}
                    </div>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    className="user-menu__item"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate(ROUTES.EMPLOYEE.PROFILE);
                    }}
                  >
                    <UserCircle size={16} aria-hidden="true" />
                    <span>My Profile</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="user-menu__item"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate(ROUTES.EMPLOYEE.SALARY);
                    }}
                  >
                    <CurrencyInr size={16} aria-hidden="true" />
                    <span>Salary Summary</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="user-menu__item"
                    onClick={() => {
                      setMenuOpen(false);
                      setPasswordModalOpen(true);
                    }}
                  >
                    <Key size={16} aria-hidden="true" />
                    <span>Change Password</span>
                  </button>

                  {HR_PORTAL_ROLES.includes(user?.role) && (
                    <a
                      href={ENV.HR_PORTAL_URL}
                      target="_blank"
                      rel="noreferrer"
                      role="menuitem"
                      className="user-menu__item"
                      onClick={() => setMenuOpen(false)}
                    >
                      <ArrowSquareOut size={16} aria-hidden="true" />
                      <span>Open HR Portal</span>
                    </a>
                  )}

                  <div className="user-menu__divider" />

                  <button
                    type="button"
                    role="menuitem"
                    className="user-menu__item user-menu__item--danger"
                    onClick={handleLogout}
                  >
                    <SignOut size={16} aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" className="app-shell__main" tabIndex={-1}>
          <div className="app-shell__content section-enter">
            <Outlet />
          </div>
        </main>
      </div>

      <ChangePasswordModal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
      />
    </div>
  );
}
