import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useEcologicalData } from '../context/EcologicalDataContext';
import WaveDecompositionPanel from '../components/WaveDecompositionPanel';
import Card from '../components/ui/Card';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateBanner';

const REGIONS = ['ALL', 'NORTH', 'CENTRAL', 'SOUTH'];
const STATUSES = [
  'ALL',
  'ghost_candidate_low_detectability',
  'possible_local_loss_high_p',
  'persisting_detected',
  'likely_unoccupied_high_p',
  'uncertain_non_detection',
];
const SPECIES = ['ALL', 'SP01', 'SP02', 'SP03', 'SP04', 'SP05', 'SP06', 'SP07', 'SP08', 'SP09', 'SP10'];

const STATUS_BADGE = {
  persisting_detected: 'badge-emerald',
  ghost_candidate_low_detectability: 'badge-amber',
  possible_local_loss_high_p: 'badge-rose',
  likely_unoccupied_high_p: 'badge-cyan',
  uncertain_non_detection: 'badge-cyan',
};

export default function PsiVsPPage() {
  const { overview, coefficients, setSelectedSiteId } = useEcologicalData();
  const [region, setRegion] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [speciesId, setSpeciesId] = useState('ALL');
  const [trajData, setTrajData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(
      `/api/trajectories?region=${encodeURIComponent(region)}&status=${encodeURIComponent(status)}&species_id=${encodeURIComponent(speciesId)}&limit=120`
    )
      .then((r) => {
        if (!r.ok) throw new Error(`API /trajectories failed (${r.status})`);
        return r.json();
      })
      .then((res) => {
        if (!cancelled) {
          setTrajData(res);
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
  }, [region, status, speciesId]);

  const items = trajData?.items ?? [];

  return (
    <main className="gpi-page-container ui-interactive">
      <div className="chapter-index">03 · Occupancy (ψ) vs. Detection (p)</div>
      <h1 className="display-headline" style={{ maxWidth: '22ch', marginBottom: '0.85rem' }}>
        Decomposing <em>occupancy</em> from detection probability.
      </h1>
      <p className="story-copy" style={{ marginBottom: '1.75rem' }}>
        Ecological occupancy (ψ) is the true probability a species inhabits a site in wave t;
        detection probability (p) is the conditional probability of recording it given presence.
        Inspect wave-level separation and filter all 1,200 W0 → W3 site-species trajectories below.
      </p>

      <div style={{ marginBottom: '1.75rem' }}>
        <WaveDecompositionPanel waveSummary={overview?.wave_summary} coefficients={coefficients} />
      </div>

      <Card
        eyebrow="W0 → W3 Site × Species Trajectories (/api/trajectories)"
        title={`Matching Trajectories (${trajData?.total_matching ?? '—'})`}
      >
        <div className="controls-bar">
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

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="gpi-select"
            aria-label="Filter by ecological status"
          >
            {STATUSES.map((st) => (
              <option key={st} value={st}>
                {st === 'ALL' ? 'Status: ALL' : st.replaceAll('_', ' ')}
              </option>
            ))}
          </select>

          <select
            value={speciesId}
            onChange={(e) => setSpeciesId(e.target.value)}
            className="gpi-select"
            aria-label="Filter by species"
          >
            {SPECIES.map((sp) => (
              <option key={sp} value={sp}>
                {sp === 'ALL' ? 'Species: ALL' : sp}
              </option>
            ))}
          </select>
        </div>

        {error && <ErrorState message={error} />}
        {loading && !error && <LoadingState message="Loading W0–W3 trajectories..." />}
        {!loading && !error && items.length === 0 && (
          <EmptyState message="No trajectories match the selected filters." />
        )}

        {!loading && !error && items.length > 0 && (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Site</th>
                  <th>Species</th>
                  <th>Region</th>
                  <th>ψ_post W0→W3</th>
                  <th>eff p W0→W3</th>
                  <th>Ghost Score</th>
                  <th>Ecological Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr
                    key={`${row.site_id}-${row.species_id}`}
                    onClick={() => setSelectedSiteId(row.site_id)}
                  >
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 500 }}>{row.site_id}</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{row.species_id}</td>
                    <td>{row.region}</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>
                      {(row.psi_post_w0 * 100).toFixed(0)}% → {(row.psi_post_w3 * 100).toFixed(0)}%
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>
                      {(row.effective_p_w0 * 100).toFixed(0)}% → {(row.effective_p_w3 * 100).toFixed(0)}%
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-amber)' }}>
                      {(row.ghost_population_score * 100).toFixed(1)}%
                    </td>
                    <td>
                      <span className={`badge ${STATUS_BADGE[row.ecological_status] || 'badge-cyan'}`}>
                        {row.ecological_status.replaceAll('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </main>
  );
}
