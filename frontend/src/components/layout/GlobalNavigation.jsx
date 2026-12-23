import React from 'react';
import { NavLink } from 'react-router-dom';
import { AUTHENTICATED_NAV_ROUTES, PUBLIC_NAV_ROUTES } from '../../routes/routeConfig';
import { useAuth } from '../../context/AuthContext';

export default function GlobalNavigation() {
  const { isAuthenticated } = useAuth();
  const routes = isAuthenticated ? AUTHENTICATED_NAV_ROUTES : PUBLIC_NAV_ROUTES;

  return (
    <nav
      className={`nav-links ${isAuthenticated ? 'is-authenticated-nav' : ''}`}
      aria-label={isAuthenticated ? 'Authenticated application navigation' : 'Public navigation'}
    >
      {routes.map((item) => (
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
