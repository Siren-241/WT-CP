import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@auth/useAuth';
import { useClickOutside } from '@hooks/useClickOutside';
import { ROUTES } from '@router/routes';
import Avatar from '@components/common/Avatar';
import { LogOut, Sliders, Shield, ChevronDown } from 'lucide-react';
import './UserMenu.css';

export default function UserMenu({ user }) {
  const [open, setOpen] = useState(false);
  const { logout } = useAuth();
  const navigate = useNavigate();
  const ref = useRef(null);

  useClickOutside(ref, () => setOpen(false));

  const userName = user?.name || 'Sarah Miller';
  const userRole = user?.role || 'HR_MANAGER';
  const userEmail = user?.email || 'sarah.hr@factory.internal';

  async function handleLogout() {
    await logout();
    navigate(ROUTES.LOGIN, { replace: true });
  }

  return (
    <div className="user-menu" ref={ref}>
      <button
        id="user-menu-trigger"
        className="user-menu__trigger"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="true"
        aria-expanded={open}
      >
        <Avatar name={userName} size="sm" />
        <div className="user-menu__header-text">
          <span className="user-menu__name">{userName}</span>
          <span className="user-menu__role-sub">{userRole}</span>
        </div>
        <ChevronDown size={14} className="user-menu__chevron" />
      </button>

      {open && (
        <div className="user-menu__dropdown animate-fade-in">
          <div className="user-menu__info">
            <p className="user-menu__info-name">{userName}</p>
            <p className="user-menu__info-email">{userEmail}</p>
            <span className="user-menu__badge">
              <Shield size={12} /> {userRole}
            </span>
          </div>

          <div className="user-menu__divider" />

          {userRole === 'SUPER_ADMIN' ? (
            <button
              className="user-menu__item"
              onClick={() => {
                setOpen(false);
                navigate(ROUTES.ADMIN.SYSTEM_SETTINGS);
              }}
            >
              <Sliders size={15} />
              <span>Plant Settings</span>
            </button>
          ) : (
            <button
              className="user-menu__item"
              onClick={() => {
                setOpen(false);
                navigate(ROUTES.HR.EXPORT);
              }}
            >
              <Sliders size={15} />
              <span>Reports & Export</span>
            </button>
          )}

          <div className="user-menu__divider" />

          <button id="logout-btn" className="user-menu__item user-menu__item--danger" onClick={handleLogout}>
            <LogOut size={15} />
            <span>Sign out</span>
          </button>
        </div>
      )}
    </div>
  );
}
