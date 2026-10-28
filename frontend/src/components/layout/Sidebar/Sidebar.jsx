import { Building2 } from 'lucide-react';
import SidebarItem from './SidebarItem';
import './Sidebar.css';

/**
 * Sidebar — collapsible navigation panel.
 * Receives `navItems` array of { label, icon, to, children? }
 */
export default function Sidebar({ navItems, title, collapsed, mobileOpen, onToggle }) {
  return (
    <aside
      className={`sidebar ${collapsed ? 'sidebar--collapsed' : ''} ${
        mobileOpen ? 'sidebar--mobile-open' : ''
      }`}
    >
      {/* ── Brand ── */}
      <div className="sidebar__brand">
        {!collapsed && (
          <div className="sidebar__logo">
            <span className="sidebar__logo-icon">
              <Building2 size={18} />
            </span>
            <span className="sidebar__logo-text">{title}</span>
          </div>
        )}
        <button
          className="sidebar__toggle"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          type="button"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {collapsed ? (
              <polyline points="9 18 15 12 9 6" />
            ) : (
              <polyline points="15 18 9 12 15 6" />
            )}
          </svg>
        </button>
      </div>

      {/* ── Navigation ── */}
      <nav className="sidebar__nav">
        {navItems.map((item) => (
          <SidebarItem key={item.to ?? item.label} item={item} collapsed={collapsed} />
        ))}
      </nav>

      {/* ── Footer ── */}
      <div className="sidebar__footer">
        {!collapsed && <p className="sidebar__version">Plant Ops Enterprise v1.2</p>}
      </div>
    </aside>
  );
}
