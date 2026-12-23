import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LogIn, LogOut, UserPlus, X } from 'lucide-react';
import { AUTHENTICATED_NAV_ROUTES, PUBLIC_NAV_ROUTES } from '../../routes/routeConfig';
import { useAuth } from '../../context/AuthContext';

export default function ResponsiveMobileMenu({ isOpen, onClose }) {
  const { isAuthenticated, user, signOut } = useAuth();
  const navigate = useNavigate();

  if (!isOpen) return null;

  const navRoutes = isAuthenticated ? AUTHENTICATED_NAV_ROUTES : PUBLIC_NAV_ROUTES;
  const displayIdentity =
    user?.user_metadata?.full_name || user?.email || 'Authenticated Operator';

  const handleLogout = async () => {
    await signOut();
    onClose();
    navigate('/', { replace: true });
  };

  return (
    <div className="gpi-mobile-backdrop ui-interactive" onClick={onClose}>
      <aside
        className="gpi-mobile-drawer"
        onClick={(e) => e.stopPropagation()}
        aria-label="Mobile navigation"
      >
        <div className="gpi-mobile-header">
          <span className="brand-mark">
            <span className="brand-dot" />
            <span>{isAuthenticated ? 'Operations Menu' : 'Navigation'}</span>
          </span>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close menu">
            <X size={16} />
          </button>
        </div>

        <nav className="gpi-mobile-links">
          {navRoutes.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) => `gpi-mobile-link ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="gpi-mobile-auth">
          {isAuthenticated ? (
            <>
              <div className="gpi-mobile-user-label">{displayIdentity}</div>
              <button type="button" className="gpi-btn gpi-btn-secondary" onClick={handleLogout}>
                <LogOut size={14} />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <NavLink to="/login" className="gpi-btn gpi-btn-secondary" onClick={onClose} style={{ flex: 1 }}>
                <LogIn size={14} />
                <span>Login</span>
              </NavLink>
              <NavLink to="/signup" className="gpi-btn gpi-btn-primary" onClick={onClose} style={{ flex: 1 }}>
                <UserPlus size={14} />
                <span>Sign Up</span>
              </NavLink>
            </div>
          )}
        </div>

        <div className="gpi-mobile-legal">
          <NavLink to="/privacy-policy" onClick={onClose}>Privacy Policy</NavLink>
          <NavLink to="/terms" onClick={onClose}>Terms of Use</NavLink>
        </div>
      </aside>
    </div>
  );
}
