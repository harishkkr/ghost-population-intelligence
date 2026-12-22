import React from 'react';
import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { PRIMARY_NAV_ROUTES } from '../../routes/routeConfig';

export default function ResponsiveMobileMenu({ isOpen, onClose }) {
  if (!isOpen) return null;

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
            <span>Navigation</span>
          </span>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close menu">
            <X size={16} />
          </button>
        </div>

        <nav className="gpi-mobile-links">
          {PRIMARY_NAV_ROUTES.map((item) => (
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

        <div className="gpi-mobile-legal">
          <NavLink to="/privacy-policy" onClick={onClose}>Privacy Policy</NavLink>
          <NavLink to="/terms" onClick={onClose}>Terms of Use</NavLink>
        </div>
      </aside>
    </div>
  );
}
