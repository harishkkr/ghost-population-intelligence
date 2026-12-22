import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useEcologicalData } from '../context/EcologicalDataContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { ErrorState, LoadingState } from '../components/ui/StateBanner';

export default function ResearchPage() {
  const { overview, rankingData, loadingOverview, apiError } = useEcologicalData();

  const fit = overview?.fit_summary ?? {};
  const status = overview?.status_breakdown ?? {};
  const waves = overview?.wave_summary ?? [];
  const regions = rankingData?.region_summary ?? [];

  return (
    <main className="gpi-page-container ui-interactive">
      <div className="chapter-index">Science · Ecological Research</div>
      <h1 className="display-headline" style={{ maxWidth: '22ch', marginBottom: '0.85rem' }}>
        Distinguishing <em>ecological change</em> from sensor silence.
      </h1>
      <p className="story-copy" style={{ marginBottom: '2rem' }}>
        This research summary presents verified findings from our label-free Marginal Maximum
        Likelihood occupancy-detection model across 120 monitoring sites, 10 indicator species,
        and 4 survey waves (W0–W3). Non-detections are never equated with species absence or
        extinction.
      </p>

      {apiError && (
        <div style={{ marginBottom: '1.25rem' }}>
          <ErrorState message={apiError} />
        </div>
      )}
      {loadingOverview && !apiError && <LoadingState message="Loading verified model metrics..." />}

      {!loadingOverview && !apiError && (
        <>
          <div className="kpi-grid" style={{ maxWidth: '100%', marginBottom: '1.75rem' }}>
            <Card eyebrow="Mean Posterior Occupancy (ψ)">
              <div className="kpi-value" style={{ color: 'var(--accent-emerald)' }}>
                {fit.mean_psi_posterior ? `${(fit.mean_psi_posterior * 100).toFixed(1)}%` : '—'}
              </div>
              <div className="kpi-note">Across 4,800 (site × species × wave) units</div>
            </Card>
            <Card eyebrow="Mean Replicate Detection (p)">
              <div className="kpi-value" style={{ color: 'var(--accent-cyan)' }}>
                {fit.mean_survey_p_observed ? `${(fit.mean_survey_p_observed * 100).toFixed(1)}%` : '—'}
              </div>
              <div className="kpi-note">Across 52,898 observed survey-species records</div>
            </Card>
            <Card eyebrow="Ghost Candidates (W3)">
              <div className="kpi-value" style={{ color: 'var(--accent-amber)' }}>
                {status.ghost_candidate_low_detectability ?? '—'}
              </div>
              <div className="kpi-note">Undetected in W3 with ψ_post ≥ 35%</div>
            </Card>
            <Card eyebrow="Possible Local Losses (W3)">
              <div className="kpi-value" style={{ color: 'var(--accent-rose)' }}>
                {status.possible_local_loss_high_p ?? '—'}
              </div>
              <div className="kpi-note">Detected in W0, undetected in W3 under eff p ≥ 50%</div>
            </Card>
          </div>

          <div className="two-col" style={{ marginBottom: '1.75rem', alignItems: 'start' }}>
            <Card eyebrow="Core Concept" title="Occupancy (ψ) vs. Detection Probability (p)">
              <p className="gpi-prose">
                In wildlife monitoring, raw detection counts conflate two distinct processes: whether
                a species actually occupies a site (<strong>ψ</strong>) and whether an acoustic or
                camera survey detects it given presence (<strong>p</strong>). Treating missed
                detections as zero occupancy underestimates biodiversity whenever survey effort
                drops or environmental noise increases.
              </p>
              <p className="gpi-prose" style={{ marginTop: '0.75rem' }}>
                In this dataset, 4,430 detector records occurred during zero-effort surveys
                (<code>active_minutes = 0</code>). Our pipeline isolates those records as missing
                data rather than non-detections, preventing artificial downward bias in ψ.
              </p>
            </Card>

            <Card eyebrow="Verified Wave Trajectory" title="Why Naive Detection Rates Mislead (W0 → W3)">
              {waves.length > 0 && (
                <div className="data-table-wrap" style={{ marginBottom: '0.75rem' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Wave</th>
                        <th>Naive Rate</th>
                        <th>Mean ψ_post</th>
                        <th>Mean eff p</th>
                      </tr>
                    </thead>
                    <tbody>
                      {waves.map((w) => (
                        <tr key={w.wave} style={{ cursor: 'default' }}>
                          <td style={{ fontFamily: 'var(--font-mono)' }}>{w.wave}</td>
                          <td style={{ fontFamily: 'var(--font-mono)' }}>
                            {(w.naive_unit_detection_rate * 100).toFixed(1)}%
                          </td>
                          <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-emerald)' }}>
                            {(w.mean_psi_posterior * 100).toFixed(1)}%
                          </td>
                          <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>
                            {(w.mean_effective_wave_p * 100).toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="gpi-prose">
                Effective wave detectability fell from 93.6% (W0) to 84.9% (W3), while posterior
                uncertainty rose from 0.103 to 0.142—showing why field verification must target
                low-detectability uncertainty rather than raw absence.
              </p>
            </Card>
          </div>

          {regions.length > 0 && (
            <Card eyebrow="Conservation Applications" title="Regional Monitoring & Audit Priorities" style={{ marginBottom: '1.75rem' }}>
              <div className="kpi-grid" style={{ maxWidth: '100%', marginTop: '0.75rem' }}>
                {regions.map((r) => (
                  <div
                    key={r.region}
                    style={{
                      padding: '0.9rem',
                      borderRadius: '10px',
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div className="kpi-label">{r.region} ({r.n_sites} sites)</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.84rem', lineHeight: 1.65 }}>
                      <div>Mean ψ_W3: {(r.mean_psi_post_w3 * 100).toFixed(1)}%</div>
                      <div>Mean eff p W3: {(r.mean_effective_p_w3 * 100).toFixed(1)}%</div>
                      <div style={{ color: 'var(--accent-amber)' }}>Ghost candidates: {r.total_ghost_candidates}</div>
                      <div style={{ color: 'var(--accent-rose)' }}>Possible losses: {r.total_possible_losses}</div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          <Card eyebrow="Explore Platform Engines" title="Continue into the Interactive Tools">
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
              <Button to="/observatory" variant="primary">Observatory <ArrowRight size={14} /></Button>
              <Button to="/bias-engine" variant="secondary">Bias Engine</Button>
              <Button to="/psi-vs-p" variant="secondary">ψ vs p Analysis</Button>
              <Button to="/field-audit" variant="secondary">Field Audit Ranker</Button>
            </div>
          </Card>
        </>
      )}
    </main>
  );
}
