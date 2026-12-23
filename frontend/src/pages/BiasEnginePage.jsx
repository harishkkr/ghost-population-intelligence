import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEcologicalData } from '../context/EcologicalDataContext';
import Card from '../components/ui/Card';
import { ErrorState, LoadingState } from '../components/ui/StateBanner';

export default function BiasEnginePage() {
  const { overview, coefficients, loadingOverview, apiError } = useEcologicalData();
  const [showDetails, setShowDetails] = useState(false);

  const pCoefs = (coefficients?.p_coefficients ?? []).filter((c) => c.term !== 'intercept');
  const warnings = overview?.warnings ?? [];
  const warningSummary = overview?.warning_summary ?? {
    total: warnings.length,
    scientific_anomalies: warnings.filter((w) => w.category !== 'configuration_notice').length,
    configuration_notices: warnings.filter((w) => w.category === 'configuration_notice').length,
  };
  const waveSummary = overview?.wave_summary ?? [];
  const maxAbs = Math.max(1, ...pCoefs.map((c) => Math.abs(c.estimate)));

  return (
    <main className="gpi-page-container ui-interactive">
      <div className="chapter-index">02 · Survey Detection Bias Engine</div>
      <h1 className="display-headline" style={{ maxWidth: '22ch', marginBottom: '0.85rem' }}>
        Separating sensor <em>bias</em> from ecological absence.
      </h1>
      <p className="story-copy" style={{ marginBottom: '2rem' }}>
        Detection probability (p) governs whether an occupied site produces a positive detector
        record. Ignoring effort drops, firmware transitions, or weather conditions causes false
        declines. All estimates below come directly from <code>/api/coefficients</code> and{' '}
        <code>/api/overview</code>.
      </p>

      {apiError && <ErrorState message={apiError} />}
      {loadingOverview && !apiError && <LoadingState message="Loading detection covariates..." />}

      {!loadingOverview && !apiError && (
        <>
          <div className="kpi-grid" style={{ maxWidth: '100%', marginBottom: '1.5rem' }}>
            <Card eyebrow="Observed Survey Records">
              <div className="kpi-value" style={{ color: 'var(--accent-cyan)' }}>52,898</div>
              <div className="kpi-note">Genuine 0/1 outcomes used in p likelihood</div>
            </Card>
            <Card eyebrow="Zero-Effort Missing">
              <div className="kpi-value" style={{ color: 'var(--accent-amber)' }}>4,430</div>
              <div className="kpi-note">Excluded from p (never treated as non-detections)</div>
            </Card>
            <Card eyebrow="Wave W0 → W3 eff p">
              <div className="kpi-value">
                {waveSummary.length >= 4
                  ? `${(waveSummary[0].mean_effective_wave_p * 100).toFixed(1)}% → ${(waveSummary[3].mean_effective_wave_p * 100).toFixed(1)}%`
                  : '—'}
              </div>
              <div className="kpi-note">Wave-level probability of ≥1 detection if occupied</div>
            </Card>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '1.5rem' }}>
            <Card eyebrow="Detection Model (p) Log-Odds" title="Covariate Effects on Detectability">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {pCoefs.map((c) => {
                  const pct = Math.min(100, (Math.abs(c.estimate) / maxAbs) * 100);
                  const pos = c.estimate >= 0;
                  return (
                    <div key={c.term} className="gpi-coef-bar-row">
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>
                        <span>{c.term}</span>
                        <span style={{ color: pos ? 'var(--accent-emerald)' : 'var(--accent-rose)' }}>
                          {pos ? '+' : ''}{c.estimate.toFixed(3)} (OR {c.odds_ratio.toFixed(2)}, SE {c.std_error.toFixed(3)})
                        </span>
                      </div>
                      <div className="bar-track" style={{ marginTop: '0.25rem' }}>
                        <div
                          className="bar-fill"
                          style={{
                            width: `${pct}%`,
                            background: pos ? 'var(--accent-emerald)' : 'var(--accent-rose)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Compact Data Quality Status Indicator with Expandable Details */}
            <Card>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  {warningSummary.total > 0 ? (
                    <ShieldAlert size={18} style={{ color: 'var(--accent-amber)', flexShrink: 0 }} />
                  ) : (
                    <ShieldCheck size={18} style={{ color: 'var(--accent-emerald)', flexShrink: 0 }} />
                  )}
                  <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>Data Quality Status</span>
                  <span className="badge badge-amber">
                    {warningSummary.scientific_anomalies} Scientific Findings
                  </span>
                  <span className="badge badge-cyan">
                    {warningSummary.configuration_notices} Config Notices
                  </span>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Raw anomalies preserved &amp; flagged; modeling uses cleaned isolation-safe tables.
                  </span>
                </div>

                <button
                  type="button"
                  className="gpi-btn gpi-btn-secondary"
                  onClick={() => setShowDetails((v) => !v)}
                  aria-expanded={showDetails}
                >
                  {showDetails ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  <span>{showDetails ? 'Hide Details' : `Inspect Details (${warnings.length})`}</span>
                </button>
              </div>

              {showDetails && (
                <div
                  style={{
                    marginTop: '1rem',
                    paddingTop: '1rem',
                    borderTop: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.6rem',
                    maxHeight: '420px',
                    overflowY: 'auto',
                  }}
                >
                  {warnings.length === 0 ? (
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                      No data-quality warnings returned by /api/overview.
                    </div>
                  ) : (
                    warnings.map((w, idx) => (
                      <div
                        key={`${w.code}-${idx}`}
                        style={{
                          padding: '0.7rem 0.85rem',
                          borderRadius: '10px',
                          background: 'rgba(255,255,255,0.03)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center', marginBottom: '0.25rem' }}>
                          <span
                            className={`badge ${
                              w.severity === 'critical'
                                ? 'badge-rose'
                                : w.severity === 'warning'
                                  ? 'badge-amber'
                                  : 'badge-cyan'
                            }`}
                          >
                            {w.severity.toUpperCase()}
                          </span>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--accent-cyan)' }}>
                            {w.source_file || w.dataset}
                            {w.affected_column && w.affected_column !== '—' ? ` · ${w.affected_column}` : ''}
                            {w.record_count != null ? ` · ${w.record_count.toLocaleString()} records` : ''}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-primary)', lineHeight: 1.45 }}>
                          {w.explanation || w.message}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </main>
  );
}
