import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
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

  const scientificWarningsCount = useMemo(
    () => (warnings ?? []).filter((w) => w.category !== 'configuration_notice' && w.severity !== 'info').length,
    [warnings]
  );

  return (
    <Card
      eyebrow="VERIFIED DATA · Phase 1 & Phase 2 Pipeline"
      title="Survey Quality & Wave Summary"
      className="gpi-cmd-panel"
    >
      <div className="gpi-verified-strip" style={{ marginBottom: '0.9rem' }}>
        <ShieldCheck size={15} style={{ color: 'var(--accent-emerald)', flexShrink: 0 }} />
        <span style={{ fontSize: '0.78rem' }}>
          Verified wave-level survey effort, detection probability (p), and posterior uncertainty.
        </span>
      </div>

      <div className="data-table-wrap" style={{ marginBottom: '0.9rem' }}>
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

      {/* Compact Data Integrity Status Indicator */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
          padding: '0.6rem 0.75rem',
          borderRadius: '8px',
          background: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          {scientificWarningsCount > 0 ? (
            <ShieldAlert size={15} style={{ color: 'var(--accent-amber)', flexShrink: 0 }} />
          ) : (
            <ShieldCheck size={15} style={{ color: 'var(--accent-emerald)', flexShrink: 0 }} />
          )}
          <span style={{ fontSize: '0.78rem', fontWeight: 500 }}>Data Integrity:</span>
          <span className={`badge ${scientificWarningsCount > 0 ? 'badge-amber' : 'badge-emerald'}`}>
            {scientificWarningsCount > 0
              ? `${sensorWarnings.length} Survey Anomalies · ${scientificWarningsCount} Scientific Findings`
              : '0 Warnings'}
          </span>
        </div>
        <Link
          to="/bias-engine"
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.72rem',
            color: 'var(--accent-cyan)',
            textDecoration: 'none',
          }}
        >
          Inspect audit &rarr;
        </Link>
      </div>
    </Card>
  );
}
