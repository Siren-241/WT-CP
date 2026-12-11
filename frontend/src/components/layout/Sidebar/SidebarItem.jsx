import { useState, useRef, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { cn } from '@utils/classNames';
import './SidebarItem.css';

/**
 * SidebarItem — navigation link supporting single links and collapsible submenus.
 * - In expanded sidebar: toggles an accordion submenu with Chevron indicator.
 * - In collapsed sidebar: toggles a floating flyout popover for submenu items.
 */
export default function SidebarItem({ item, collapsed }) {
  const { label, icon, to, children } = item;
  const hasChildren = Array.isArray(children) && children.length > 0;
  const location = useLocation();

  const isChildActive =
    hasChildren &&
    children.some(
      (c) =>
        location.pathname === c.to ||
        location.pathname.startsWith(`${c.to}/`)
    );

  const [isOpen, setIsOpen] = useState(isChildActive);
  const [flyoutOpen, setFlyoutOpen] = useState(false);
  const [flyoutPos, setFlyoutPos] = useState({ top: 0, left: 72 });

  const itemRef = useRef(null);
  const flyoutRef = useRef(null);

  // Auto-expand if active route changes to one of the children
  useEffect(() => {
    if (isChildActive) {
      setIsOpen(true);
    }
  }, [isChildActive]);

  // Close flyout if sidebar expands
  useEffect(() => {
    if (!collapsed) {
      setFlyoutOpen(false);
    }
  }, [collapsed]);

  // Click outside listener for flyout
  useEffect(() => {
    if (!flyoutOpen) return;
    function handleClickOutside(e) {
      if (
        itemRef.current &&
        !itemRef.current.contains(e.target) &&
        flyoutRef.current &&
        !flyoutRef.current.contains(e.target)
      ) {
        setFlyoutOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [flyoutOpen]);

  // Handle collapsed icon click
  const handleCollapsedClick = (e) => {
    e.preventDefault();
    if (itemRef.current) {
      const rect = itemRef.current.getBoundingClientRect();
      setFlyoutPos({ top: rect.top, left: rect.right + 8 });
    }
    setFlyoutOpen((prev) => !prev);
  };

  // ── Standard Single Item ──
  if (!hasChildren) {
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

  // ── Collapsible Submenu Item ──
  return (
    <div className="sidebar-group" ref={itemRef}>
      {collapsed ? (
        <button
          type="button"
          className={cn(
            'sidebar-item',
            'sidebar-item--collapsed-parent',
            (isChildActive || flyoutOpen) && 'sidebar-item--active'
          )}
          onClick={handleCollapsedClick}
          title={label}
          aria-haspopup="true"
          aria-expanded={flyoutOpen}
        >
          <span className="sidebar-item__icon">{icon}</span>
        </button>
      ) : (
        <button
          type="button"
          className={cn(
            'sidebar-item',
            'sidebar-item--parent',
            (isChildActive || isOpen) && 'sidebar-item--active'
          )}
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
        >
          <span className="sidebar-item__icon">{icon}</span>
          <span className="sidebar-item__label">{label}</span>
          <ChevronDown
            size={14}
            className={cn('sidebar-item__chevron', isOpen && 'sidebar-item__chevron--open')}
          />
        </button>
      )}

      {/* Expanded Accordion Submenu */}
      {!collapsed && isOpen && (
        <div className="sidebar-submenu animate-fade-in">
          {children.map((child) => (
            <NavLink
              key={child.to}
              to={child.to}
              className={({ isActive }) =>
                cn('sidebar-submenu__item', isActive && 'sidebar-submenu__item--active')
              }
            >
              {/* <span className="sidebar-submenu__bullet" /> */}
              <span className="sidebar-submenu__label">{child.label}</span>
            </NavLink>
          ))}
        </div>
      )}

      {/* Collapsed Flyout Popover */}
      {collapsed &&
        flyoutOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={flyoutRef}
            className="sidebar-flyout animate-fade-in"
            style={{ top: `${flyoutPos.top}px`, left: `${flyoutPos.left}px` }}
            role="menu"
            aria-label={label}
          >
            <div className="sidebar-flyout__header">
              <span className="sidebar-flyout__title">{label}</span>
            </div>
            <div className="sidebar-flyout__list">
              {children.map((child) => (
                <NavLink
                  key={child.to}
                  to={child.to}
                  onClick={() => setFlyoutOpen(false)}
                  className={({ isActive }) =>
                    cn('sidebar-flyout__item', isActive && 'sidebar-flyout__item--active')
                  }
                  role="menuitem"
                >
                  <span className="sidebar-flyout__label">{child.label}</span>
                </NavLink>
              ))}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
