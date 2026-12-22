import React from 'react';

const REGIONS = ['ALL', 'NORTH', 'CENTRAL', 'SOUTH'];

export default function BudgetRankerPanel({
  budget,
  onBudgetChange,
  regionFilter,
  onRegionChange,
  rankingData,
  onSelectSite,
  loading,
}) {
  const sites = rankingData?.sites ?? [];
  const regSummary = rankingData?.region_summary ?? [];

  return (
    <div className="ui-interactive">
      <div className="glass-card" style={{ marginBottom: '1.25rem' }}>
        <div className="controls-bar">
          <div>
            <div className="kpi-label">Field Verification Budget: {budget} units</div>
            <input
              type="range"
              min={0}
              max={160}
              step={5}
              value={budget}
              onChange={(e) => onBudgetChange(Number(e.target.value))}
              className="budget-slider"
            />
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {REGIONS.map((reg) => (
              <button
                key={reg}
                className={`region-btn ${regionFilter === reg ? 'active' : ''}`}
                onClick={() => onRegionChange(reg)}
              >
                {reg}
              </button>
            ))}
          </div>

          <div style={{ marginLeft: 'auto', display: 'flex', gap: '1.5rem', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
            <div>
              <div className="kpi-label">Selected Sites</div>
              <div style={{ color: 'var(--accent-emerald)' }}>
                {rankingData?.selected_sites_count ?? '—'} (cost {rankingData?.selected_total_cost ?? 0}/{budget})
              </div>
            </div>
            <div>
              <div className="kpi-label">Ghost Candidates Covered</div>
              <div style={{ color: 'var(--accent-amber)' }}>
                {rankingData?.selected_ghost_candidates ?? 0}
              </div>
            </div>
            <div>
              <div className="kpi-label">Possible Losses Covered</div>
              <div style={{ color: 'var(--accent-rose)' }}>
                {rankingData?.selected_possible_losses ?? 0}
              </div>
            </div>
          </div>
        </div>

        {regSummary.length > 0 && (
          <div className="kpi-grid" style={{ maxWidth: '100%', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
            {regSummary.map((r) => (
              <div key={r.region} style={{ padding: '0.75rem 0.9rem', borderRadius: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
                <div className="kpi-label">{r.region} ({r.n_sites} sites)</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', display: 'flex', justifyContent: 'space-between' }}>
                  <span>Value: {r.total_verification_value.toFixed(1)}</span>
                  <span style={{ color: 'var(--accent-amber)' }}>Ghosts: {r.total_ghost_candidates}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="glass-card" style={{ padding: '0.5rem' }}>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Site</th>
                <th>Region</th>
                <th>Cost</th>
                <th>Budget Status</th>
                <th>Value / Cost</th>
                <th>ψ_post W3</th>
                <th>eff p W3</th>
                <th>Ghosts</th>
                <th>Poss. Loss</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    Re-solving 0-1 knapsack optimization...
                  </td>
                </tr>
              )}
              {!loading &&
                sites.map((s) => (
                  <tr key={s.site_id} onClick={() => onSelectSite(s)}>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>#{s.efficiency_rank}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 500 }}>{s.site_id}</td>
                    <td>{s.region}</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{s.audit_cost}</td>
                    <td>
                      {s.selected_in_budget ? (
                        <span className="badge badge-emerald">SELECTED</span>
                      ) : (
                        <span className="badge badge-cyan">DEFERRED</span>
                      )}
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{s.value_per_cost.toFixed(3)}</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{(s.mean_psi_post_w3 * 100).toFixed(1)}%</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{(s.mean_effective_p_w3 * 100).toFixed(1)}%</td>
                    <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-amber)' }}>
                      {s.ghost_candidate_species_count}
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-rose)' }}>
                      {s.possible_loss_species_count}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
