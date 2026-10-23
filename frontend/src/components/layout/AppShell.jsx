import { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar/Sidebar';
import Navbar from './Navbar/Navbar';
import './AppShell.css';

/**
 * AppShell — composes the Sidebar + Navbar + responsive main content area.
 * Dynamically expands navbar and content when the sidebar collapses.
 * On smaller screens, provides an overlay mobile drawer.
 */
export default function AppShell({ navItems = [], sidebarTitle = 'Dashboard', children }) {
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem('sidebar_collapsed') === 'true';
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  // Close mobile drawer on route navigation
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const toggleSidebar = () => {
    if (window.innerWidth <= 768) {
      setMobileOpen((m) => !m);
    } else {
      setCollapsed((c) => {
        const next = !c;
        localStorage.setItem('sidebar_collapsed', String(next));
        return next;
      });
    }
  };

  return (
    <div
      className={`app-shell ${collapsed ? 'app-shell--collapsed' : ''} ${
        mobileOpen ? 'app-shell--mobile-open' : ''
      }`}
    >
      {/* Mobile Drawer Overlay Backdrop */}
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <Sidebar
        navItems={navItems}
        title={sidebarTitle}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggle={toggleSidebar}
      />

      <div className="app-shell__body">
        <Navbar onMenuToggle={toggleSidebar} />
        <main className="app-shell__main">
          <div className="app-shell__content animate-fade-in">
            {children ?? <Outlet />}
          </div>
        </main>
      </div>
    </div>
  );
}
