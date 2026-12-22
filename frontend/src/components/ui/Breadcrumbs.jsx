import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { ALL_ROUTES_META } from '../../routes/routeConfig';

export default function Breadcrumbs() {
  const { pathname } = useLocation();
  if (pathname === '/') return null;

  const meta = ALL_ROUTES_META[pathname] ?? { title: 'Page Not Found', section: 'System' };

  return (
    <nav className="gpi-breadcrumbs ui-interactive" aria-label="Breadcrumb">
      <Link to="/">Home</Link>
      <ChevronRight size={13} />
      <span>{meta.section}</span>
      <ChevronRight size={13} />
      <span className="gpi-breadcrumb-current">{meta.title}</span>
    </nav>
  );
}
