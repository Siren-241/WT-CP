import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar/Sidebar';
import Navbar  from './Navbar/Navbar';
import './AppShell.css';

/**
 * AppShell — composes the Sidebar + Navbar + main content area.
 * Accepts `navItems` and `sidebarTitle` as props so each role layout
 * can inject its own navigation without duplicating the shell structure.
 */
export default function AppShell({ navItems = [], sidebarTitle = 'Dashboard', children }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className={`app-shell ${collapsed ? 'app-shell--collapsed' : ''}`}>
      <Sidebar
        navItems={navItems}
        title={sidebarTitle}
        collapsed={collapsed}
        onToggle={() => setCollapsed((c) => !c)}
      />
      <div className="app-shell__body">
        <Navbar onMenuToggle={() => setCollapsed((c) => !c)} />
        <main className="app-shell__main">
          <div className="app-shell__content animate-fade-in">
            {children ?? <Outlet />}
          </div>
        </main>
      </div>
    </div>
  );
}
