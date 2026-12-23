import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, LogOut, Menu, Search, UserPlus } from 'lucide-react';
import GlobalNavigation from './GlobalNavigation';
import { useAuth } from '../../context/AuthContext';

export default function GlobalHeader({ onOpenSearch, onOpenMobileMenu }) {
  const { isAuthenticated, user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  return (
    <header className="top-nav ui-interactive">
      <Link to="/" className="brand-mark" style={{ textDecoration: 'none' }}>
        <span className="brand-dot" />
        <span>Ghost Population Intelligence</span>
      </Link>

      <GlobalNavigation />

      <div className="gpi-header-actions">
        <button
          type="button"
          className="gpi-icon-btn"
          onClick={onOpenSearch}
          aria-label="Search sites, species, and pages"
          title="Search (sites, species, pages)"
        >
          <Search size={15} />
          <span className="gpi-search-btn-label">Search</span>
        </button>

        {isAuthenticated ? (
          <div className="gpi-header-auth">
            <span className="gpi-header-user" title={user?.email || 'Authenticated Operator'}>
              {user?.email || 'Operator'}
            </span>
            <button
              type="button"
              className="gpi-icon-btn"
              onClick={handleLogout}
              aria-label="Logout"
              title="Logout"
            >
              <LogOut size={15} />
              <span className="gpi-search-btn-label">Logout</span>
            </button>
          </div>
        ) : (
          <div className="gpi-header-auth">
            <Link to="/login" className="gpi-icon-btn" style={{ textDecoration: 'none' }}>
              <LogIn size={14} />
              <span className="gpi-search-btn-label">Login</span>
            </Link>
            <Link
              to="/signup"
              className="gpi-icon-btn gpi-header-signup-btn"
              style={{ textDecoration: 'none' }}
            >
              <UserPlus size={14} />
              <span className="gpi-search-btn-label">Sign Up</span>
            </Link>
          </div>
        )}

        <button
          type="button"
          className="gpi-icon-btn gpi-hamburger"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={18} />
        </button>
      </div>
    </header>
  );
}
