import React from 'react';
import { NavLink } from 'react-router-dom';
import { PRIMARY_NAV_ROUTES } from '../../routes/routeConfig';

export default function GlobalNavigation() {
  return (
    <nav className="nav-links" aria-label="Primary navigation">
      {PRIMARY_NAV_ROUTES.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.path === '/'}
          className={({ isActive }) => (isActive ? 'active' : '')}
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
