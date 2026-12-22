import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../api/client';
import { useEcologicalData } from '../context/EcologicalDataContext';
import Card from '../components/ui/Card';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateBanner';

const REGIONS = ['ALL', 'NORTH', 'CENTRAL', 'SOUTH'];

export default function ObservatoryPage() {
  const { overview, setSelectedSiteId } = useEcologicalData();
  const [sites, setSites] = useState([]);
  const [region, setRegion] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getSites(region)
      .then((res) => {
        if (!cancelled) {
          setSites(res.sites ?? []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [region]);

  const filteredSites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sites;
    return sites.filter(
      (s) =>
        s.site_id.toLowerCase().includes(q) ||
        s.region.toLowerCase().includes(q)
    );
  }, [sites, searchQuery]);

  const species = overview?.species ?? [];

  return (
    <main className="gpi-page-container ui-overlay">
      <div className="chapter-index">01 · Interactive Ecological Monitoring</div>
      <h1 className="display-headline" style={{ maxWidth: '20ch', marginBottom: '0.85rem' }}>
        3D Forest <em>Observatory</em>
      </h1>
      <p className="story-copy" style={{ marginBottom: '1.75rem' }}>
        Explore the live 3D woodland, wildlife silhouettes, and trunk-mounted camera traps in the
        background while inspecting real monitoring sites (`SITE-001`–`SITE-120`) and indicator
        species (`SP01`–`SP10`). Click any site to open its full 10-species audit dossier.
      </p>

      {error && (
        <div className="ui-interactive" style={{ marginBottom: '1.25rem' }}>
          <ErrorState message={error} />
        </div>
      )}

      <div className="two-col ui-interactive" style={{ alignItems: 'start' }}>
        <Card eyebrow="Monitoring Sites (Real /api/sites)" title={`Sites (${filteredSites.length})`}>
          <div className="controls-bar" style={{ marginBottom: '0.9rem' }}>
            <div className="gpi-inline-search">
              <Search size={14} style={{ color: 'var(--accent-cyan)' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by SITE-ID or region..."
                className="gpi-inline-input"
              />
            </div>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              {REGIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`region-btn ${region === r ? 'active' : ''}`}
                  onClick={() => setRegion(r)}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <LoadingState message="Loading monitoring sites..." />
          ) : filteredSites.length === 0 ? (
            <EmptyState message="No monitoring sites match your filter." />
          ) : (
            <div className="data-table-wrap" style={{ maxHeight: '380px' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Site</th>
                    <th>Region</th>
                    <th>ψ_post W3</th>
                    <th>eff p W3</th>
                    <th>Ghosts</th>
                    <th>Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSites.map((s) => (
                    <tr key={s.site_id} onClick={() => setSelectedSiteId(s.site_id)}>
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 500 }}>{s.site_id}</td>
                      <td>{s.region}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-emerald)' }}>
                        {(s.mean_psi_post_w3 * 100).toFixed(1)}%
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>
                        {(s.mean_effective_p_w3 * 100).toFixed(1)}%
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-amber)' }}>
                        {s.ghost_candidate_species_count}
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{s.audit_cost}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card eyebrow="Indicator Species Registry (SP01–SP10)" title="Modality Suitability & Conservation Weights">
          {species.length === 0 ? (
            <LoadingState message="Loading species traits..." />
          ) : (
            <div className="data-table-wrap" style={{ maxHeight: '440px' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Guild</th>
                    <th>Audio</th>
                    <th>Camera</th>
                    <th>Weight</th>
                  </tr>
                </thead>
                <tbody>
                  {species.map((sp) => (
                    <tr key={sp.species_id} style={{ cursor: 'default' }}>
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 500 }}>{sp.species_id}</td>
                      <td>{sp.guild.replaceAll('_', ' ')}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>
                        {(sp.audio_suitability * 100).toFixed(0)}%
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-emerald)' }}>
                        {(sp.camera_suitability * 100).toFixed(0)}%
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{sp.conservation_weight}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </main>
  );
}
