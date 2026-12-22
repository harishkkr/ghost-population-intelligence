import React, { useMemo } from 'react';
import { Activity, ShieldCheck } from 'lucide-react';
import Card from '../ui/Card';

export default function VerifiedSurveyAuditPanel({ waveSummary = [], warnings = [] }) {
  const sensorWarnings = useMemo(
    () =>
      (warnings ?? []).filter((w) =>
        [
          'ZERO_EFFORT_MISSING_DETECTIONS',
          'ACTIVE_SURVEY_MISSING_DETECTIONS',
          'NEGATIVE_ACTIVE_MINUTES',
          'ACTIVE_EXCEEDS_SCHEDULED',
          'OUT_OF_RANGE_UNIT_INTERVAL',
        ].includes(w.code)
      ),
    [warnings]
  );

  return (
    <Card
      eyebrow="VERIFIED DATA · Phase 1 & Phase 2 Pipeline"
      title="Survey Quality & Data-Quality Audit"
      className="gpi-cmd-panel"
    >
      <div className="gpi-verified-strip" style={{ marginBottom: '0.9rem' }}>
        <ShieldCheck size={15} style={{ color: 'var(--accent-emerald)', flexShrink: 0 }} />
        <span style={{ fontSize: '0.78rem' }}>
          Verified wave-level survey effort, detection probability (p), and Phase 1 anomaly logs.
        </span>
      </div>

      <div className="data-table-wrap" style={{ marginBottom: '1rem' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Wave</th>
              <th>Mean Survey p</th>
              <th>Effective p</th>
              <th>Uncertainty (Std)</th>
            </tr>
          </thead>
          <tbody>
            {waveSummary.map((w) => (
              <tr key={w.wave} style={{ cursor: 'default' }}>
                <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 500 }}>{w.wave}</td>
                <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>
                  {(w.mean_survey_p * 100).toFixed(1)}%
                </td>
                <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-emerald)' }}>
                  {(w.mean_effective_wave_p * 100).toFixed(1)}%
                </td>
                <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-amber)' }}>
                  {w.mean_posterior_uncertainty_std.toFixed(4)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="kpi-label" style={{ marginBottom: '0.45rem' }}>
        <Activity size={12} style={{ verticalAlign: '-1px', marginRight: '0.3rem' }} />
        Verified Survey-Log Anomalies ({sensorWarnings.length})
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '210px', overflowY: 'auto' }}>
        {sensorWarnings.slice(0, 6).map((w, idx) => (
          <div key={`${w.code}-${idx}`} className="gpi-cmd-warn-item">
            <span className="badge badge-amber">{w.code}</span>
            <p>{w.message}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
