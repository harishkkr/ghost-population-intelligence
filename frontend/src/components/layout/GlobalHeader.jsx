import React from 'react';
import { Link } from 'react-router-dom';
import { Menu, Search } from 'lucide-react';
import GlobalNavigation from './GlobalNavigation';

export default function GlobalHeader({ onOpenSearch, onOpenMobileMenu }) {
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
