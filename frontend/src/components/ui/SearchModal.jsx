import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, MapPin, Compass, Layers } from 'lucide-react';
import { ALL_ROUTES_META } from '../../routes/routeConfig';
import { useEcologicalData } from '../../context/EcologicalDataContext';

export default function SearchModal({ isOpen, onClose }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const { overview, rankingData, setSelectedSiteId } = useEcologicalData();

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    const routeItems = Object.entries(ALL_ROUTES_META)
      .filter(([path, meta]) => {
        if (!q) return true;
        return (
          path.toLowerCase().includes(q) ||
          meta.title.toLowerCase().includes(q) ||
          meta.section.toLowerCase().includes(q)
        );
      })
      .slice(0, 6)
      .map(([path, meta]) => ({
        kind: 'route',
        id: path,
        title: meta.title,
        subtitle: `${meta.section} · ${path}`,
        path,
      }));

    // Real monitoring sites from /api/ranking (120 sites)
    const siteItems = (rankingData?.sites ?? [])
      .filter((s) => {
        if (!q) return false;
        return (
          s.site_id.toLowerCase().includes(q) ||
          s.region.toLowerCase().includes(q)
        );
      })
      .slice(0, 8)
      .map((s) => ({
        kind: 'site',
        id: s.site_id,
        title: `${s.site_id} · ${s.region}`,
        subtitle: `ψ_post W3: ${(s.mean_psi_post_w3 * 100).toFixed(1)}% · Ghosts: ${s.ghost_candidate_species_count} · Cost: ${s.audit_cost}`,
        siteId: s.site_id,
      }));

    // Real species from /api/overview (SP01-SP10)
    const speciesItems = (overview?.species ?? [])
      .filter((sp) => {
        if (!q) return false;
        return (
          sp.species_id.toLowerCase().includes(q) ||
          sp.guild.toLowerCase().includes(q)
        );
      })
      .slice(0, 6)
      .map((sp) => ({
        kind: 'species',
        id: sp.species_id,
        title: `${sp.species_id} · ${sp.guild.replaceAll('_', ' ')}`,
        subtitle: `Audio suit: ${sp.audio_suitability} · Camera suit: ${sp.camera_suitability} · Weight: ${sp.conservation_weight}`,
      }));

    return [...routeItems, ...siteItems, ...speciesItems];
  }, [overview, query, rankingData]);

  if (!isOpen) return null;

  const handleSelect = (item) => {
    if (item.kind === 'route') {
      navigate(item.path);
    } else if (item.kind === 'site') {
      setSelectedSiteId(item.siteId);
    } else if (item.kind === 'species') {
      navigate('/psi-vs-p');
    }
    onClose();
  };

  return (
    <div className="gpi-search-backdrop ui-interactive" onClick={onClose} role="dialog" aria-modal="true" aria-label="Search observatory">
      <div className="gpi-search-panel" onClick={(e) => e.stopPropagation()}>
        <div className="gpi-search-input-row">
          <Search size={17} style={{ color: 'var(--accent-cyan)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, site IDs (e.g. SITE-115, NORTH), or species (SP01, amphibian)..."
            className="gpi-search-input"
          />
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close search">
            <X size={15} />
          </button>
        </div>

        <div className="gpi-search-results">
          {results.length === 0 ? (
            <div className="gpi-search-empty">No matching routes, sites, or species found.</div>
          ) : (
            results.map((item) => (
              <button
                key={`${item.kind}-${item.id}`}
                type="button"
                className="gpi-search-item"
                onClick={() => handleSelect(item)}
              >
                <span className="gpi-search-icon">
                  {item.kind === 'route' && <Compass size={15} />}
                  {item.kind === 'site' && <MapPin size={15} />}
                  {item.kind === 'species' && <Layers size={15} />}
                </span>
                <span className="gpi-search-text">
                  <span className="gpi-search-title">{item.title}</span>
                  <span className="gpi-search-sub">{item.subtitle}</span>
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
