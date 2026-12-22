import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { getDemoAnimalInfo } from '../utils/speciesDemoMap';

const STATUS_BADGE = {
  persisting_detected: 'badge-emerald',
  ghost_candidate_low_detectability: 'badge-amber',
  possible_local_loss_high_p: 'badge-rose',
  likely_unoccupied_high_p: 'badge-cyan',
  uncertain_non_detection: 'badge-cyan',
};

export default function SiteInspectorDrawer({ siteId, onClose }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!siteId) return;
    let cancelled = false;
    setDetail(null);
    setError(null);
    api
      .getSiteDetail(siteId)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [siteId]);

  if (!siteId) return null;

  const traj = detail?.trajectories_w0_w3 ?? [];
  const seenList = traj.filter((r) => r.seen_w3);
  const heardList = traj.filter((r) => r.heard_w3);
  const ghostList = traj.filter((r) => r.ecological_status === 'ghost_candidate_low_detectability');

  return (
    <div className="drawer-backdrop ui-interactive" onClick={onClose}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div>
            <div className="kpi-label">Site Field-Audit Dossier</div>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '2.1rem', fontWeight: 400 }}>
              {siteId}
            </h2>
          </div>
          <button className="close-btn" onClick={onClose}>
            Close
          </button>
        </div>

        {error && <p style={{ color: 'var(--accent-rose)' }}>{error}</p>}
        {!detail && !error && <p style={{ color: 'var(--text-muted)' }}>Loading site trajectories...</p>}

        {detail && (
          <>
            <div className="kpi-grid" style={{ marginBottom: '1rem', gridTemplateColumns: 'repeat(3, 1fr)' }}>
              <div className="glass-card">
                <div className="kpi-label">Region / Cost</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.05rem' }}>
                  {detail.site.region} · Cost {detail.site.audit_cost}
                </div>
              </div>
              <div className="glass-card">
                <div className="kpi-label">Mean ψ_post (W3)</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.05rem', color: 'var(--accent-emerald)' }}>
                  {(detail.site.mean_psi_post_w3 * 100).toFixed(1)}%
                </div>
              </div>
              <div className="glass-card">
                <div className="kpi-label">Mean eff p (W3)</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.05rem', color: 'var(--accent-cyan)' }}>
                  {(detail.site.mean_effective_p_w3 * 100).toFixed(1)}%
                </div>
              </div>
            </div>

            <div className="glass-card" style={{ marginBottom: '1rem', padding: '0.9rem 1rem' }}>
              <div className="kpi-label" style={{ marginBottom: '0.45rem' }}>
                W3 Sensor Summary (Real Camera / Audio Detections & Ghost Candidates)
              </div>
              <div style={{ fontSize: '0.8rem', lineHeight: 1.6, fontFamily: 'var(--font-mono)' }}>
                <div>
                  <span style={{ color: 'var(--accent-emerald)' }}>Seen (Camera): </span>
                  {seenList.length > 0
                    ? seenList.map((r) => `${r.species_id} [${getDemoAnimalInfo(r.species_id).animal}]`).join(', ')
                    : 'None'}
                </div>
                <div>
                  <span style={{ color: 'var(--accent-cyan)' }}>Heard (Audio): </span>
                  {heardList.length > 0
                    ? heardList.map((r) => `${r.species_id} [${getDemoAnimalInfo(r.species_id).animal}]`).join(', ')
                    : 'None'}
                </div>
                <div>
                  <span style={{ color: 'var(--accent-amber)' }}>Possibly Missed (Ghost): </span>
                  {ghostList.length > 0
                    ? ghostList.map((r) => `${r.species_id} [${getDemoAnimalInfo(r.species_id).animal}]`).join(', ')
                    : 'None'}
                </div>
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.45rem' }}>
                Note: Animal names marked "(demo)" are visual placeholders mapped from dataset guilds;
                all counts and statuses come from real W3 survey records.
              </div>
            </div>

            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Species (Demo Animal)</th>
                    <th>W3 Seen / Heard</th>
                    <th>ψ_post W0→W3</th>
                    <th>eff p W3</th>
                    <th>W3 Status</th>
                  </tr>
                </thead>
                <tbody>
                  {traj.map((row) => {
                    const demoInfo = getDemoAnimalInfo(row.species_id);
                    return (
                      <tr key={row.species_id}>
                        <td style={{ fontFamily: 'var(--font-mono)' }}>
                          <div>{row.species_id} · {demoInfo.animal}</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{row.guild}</div>
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem' }}>
                          {row.seen_w3 ? `Seen (${row.seen_count_w3})` : '—'}
                          {' / '}
                          {row.heard_w3 ? `Heard (${row.heard_count_w3})` : '—'}
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)' }}>
                          {(row.psi_post_w0 * 100).toFixed(0)}% → {(row.psi_post_w3 * 100).toFixed(0)}%
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)' }}>
                          {(row.effective_p_w3 * 100).toFixed(1)}%
                        </td>
                        <td>
                          <span className={`badge ${STATUS_BADGE[row.ecological_status] || 'badge-cyan'}`}>
                            {row.ecological_status.replaceAll('_', ' ')}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
