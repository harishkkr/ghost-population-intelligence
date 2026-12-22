import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Card from '../ui/Card';

const TOOLTIP_STYLE = {
  backgroundColor: '#080d12',
  border: '1px solid rgba(130, 175, 165, 0.28)',
  borderRadius: '8px',
  fontSize: '12px',
  fontFamily: 'JetBrains Mono, monospace',
  color: '#edf4f2',
};

export default function BiodiversityAnalyticsPanel({
  waveSummary = [],
  statusBreakdown = {},
  regionSummary = [],
  regionFilter = 'ALL',
}) {
  const waveChartData = useMemo(
    () =>
      (waveSummary ?? []).map((w) => ({
        wave: w.wave,
        psiPost: Number((w.mean_psi_posterior * 100).toFixed(1)),
        effP: Number((w.mean_effective_wave_p * 100).toFixed(1)),
        naiveRate: Number((w.naive_unit_detection_rate * 100).toFixed(1)),
      })),
    [waveSummary]
  );

  const regionChartData = useMemo(() => {
    const filtered =
      regionFilter === 'ALL'
        ? regionSummary
        : regionSummary.filter((r) => r.region === regionFilter);

    return filtered.map((r) => ({
      region: r.region,
      ghostCandidates: r.total_ghost_candidates,
      possibleLosses: r.total_possible_losses,
      psiW3: Number((r.mean_psi_post_w3 * 100).toFixed(1)),
      effPW3: Number((r.mean_effective_p_w3 * 100).toFixed(1)),
    }));
  }, [regionSummary, regionFilter]);

  const statusRows = useMemo(
    () => [
      { key: 'persisting_detected', label: 'Persisting (Detected W3)', color: '#4ef2b2', count: statusBreakdown.persisting_detected ?? 0 },
      { key: 'ghost_candidate_low_detectability', label: 'Ghost Candidate (ψ_post ≥ 35%)', color: '#f5a623', count: statusBreakdown.ghost_candidate_low_detectability ?? 0 },
      { key: 'possible_local_loss_high_p', label: 'Possible Local Loss (eff p ≥ 50%)', color: '#ff5b6e', count: statusBreakdown.possible_local_loss_high_p ?? 0 },
      { key: 'likely_unoccupied_high_p', label: 'Likely Unoccupied (eff p ≥ 50%)', color: '#67d4ff', count: statusBreakdown.likely_unoccupied_high_p ?? 0 },
      { key: 'uncertain_non_detection', label: 'Uncertain Non-Detection', color: '#8ea49f', count: statusBreakdown.uncertain_non_detection ?? 0 },
    ],
    [statusBreakdown]
  );

  return (
    <Card
      eyebrow="VERIFIED DATA · /api/overview & /api/ranking"
      title="Biodiversity & Occupancy-Detection Analytics"
      className="gpi-cmd-panel"
    >
      <div className="gpi-cmd-charts-grid">
        <div className="gpi-cmd-chart-box">
          <div className="kpi-label" style={{ marginBottom: '0.5rem' }}>
            Wave W0–W3: Modeled ψ_post vs. Effective p vs. Naive Rate (%)
          </div>
          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer>
              <ComposedChart data={waveChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                <XAxis dataKey="wave" stroke="#8ea49f" fontSize={11} />
                <YAxis stroke="#8ea49f" fontSize={11} domain={[0, 100]} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono, monospace' }} />
                <Bar dataKey="naiveRate" name="Naive Rate %" fill="rgba(103, 212, 255, 0.35)" radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="psiPost" name="ψ_post %" stroke="#4ef2b2" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="effP" name="Effective p %" stroke="#f5a623" strokeWidth={2.5} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="gpi-cmd-chart-box">
          <div className="kpi-label" style={{ marginBottom: '0.5rem' }}>
            Regional Risk: Ghost Candidates vs. Possible Local Losses
          </div>
          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer>
              <BarChart data={regionChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                <XAxis dataKey="region" stroke="#8ea49f" fontSize={11} />
                <YAxis stroke="#8ea49f" fontSize={11} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono, monospace' }} />
                <Bar dataKey="ghostCandidates" name="Ghost Candidates" fill="#f5a623" radius={[4, 4, 0, 0]} />
                <Bar dataKey="possibleLosses" name="Possible Losses" fill="#ff5b6e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="gpi-cmd-status-strip">
        {statusRows.map((row) => (
          <div key={row.key} className="gpi-cmd-status-chip">
            <span className="gpi-cmd-status-dot" style={{ background: row.color }} />
            <span className="gpi-cmd-status-lbl">{row.label}</span>
            <strong style={{ fontFamily: 'var(--font-mono)', color: row.color }}>{row.count}</strong>
          </div>
        ))}
      </div>
    </Card>
  );
}
