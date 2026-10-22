import { NavLink } from 'react-router-dom';
import { cn } from '@utils/classNames';
import './SidebarItem.css';

/**
 * SidebarItem — a single navigation link in the sidebar.
 * Shows icon always; label only when not collapsed.
 * Uses NavLink for automatic active class management.
 */
export default function SidebarItem({ item, collapsed }) {
  const { label, icon, to } = item;

  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn('sidebar-item', isActive && 'sidebar-item--active')
      }
      title={collapsed ? label : undefined}
      end={to === '/dashboard'}
    >
      <span className="sidebar-item__icon">{icon}</span>
      {!collapsed && <span className="sidebar-item__label">{label}</span>}
    </NavLink>
  );
}
