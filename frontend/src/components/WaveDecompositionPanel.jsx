import React from 'react';

export default function WaveDecompositionPanel({ waveSummary, coefficients }) {
  const pCoefs = (coefficients?.p_coefficients ?? []).filter((c) => c.term !== 'intercept').slice(0, 10);
  const psiCoefs = (coefficients?.psi_coefficients ?? []).filter((c) => c.term !== 'intercept').slice(0, 10);

  return (
    <div className="two-col ui-interactive">
      <div className="glass-card">
        <div className="kpi-label" style={{ marginBottom: '1rem' }}>
          Wave-by-Wave Separation: Occupancy (ψ_post) vs. Effective Detection (p) vs. Naive Rate
        </div>
        <div className="wave-bars">
          {(waveSummary ?? []).map((w) => (
            <div key={w.wave} className="wave-row">
              <div className="wave-tag">{w.wave}</div>
              <div className="bar-stack">
                <div className="bar-meta">
                  <span>ψ_post {(w.mean_psi_posterior * 100).toFixed(1)}%</span>
                  <span>eff p {(w.mean_effective_wave_p * 100).toFixed(1)}%</span>
                  <span>naive {(w.naive_unit_detection_rate * 100).toFixed(1)}%</span>
                </div>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${Math.min(100, w.mean_psi_posterior * 100)}%`,
                      background: 'linear-gradient(90deg, #4ef2b2, #67d4ff)',
                    }}
                  />
                </div>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${Math.min(100, w.mean_effective_wave_p * 100)}%`,
                      background: '#f5a623',
                    }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: '1rem', fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
          Top bar: modeled posterior occupancy (ψ_post). Bottom bar: effective wave detectability (p).
          Notice that effective detection probability drops from 93.6% in W0 to 84.9% in W3 while
          posterior uncertainty rises from 0.103 to 0.142.
        </div>
      </div>

      <div className="glass-card">
        <div className="kpi-label" style={{ marginBottom: '0.75rem' }}>
          Model Drivers (Log-Odds Estimates)
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
          <div>
            <div style={{ fontSize: '0.74rem', color: 'var(--accent-amber)', fontFamily: 'var(--font-mono)', marginBottom: '0.45rem' }}>
              Detection (p) Covariates
            </div>
            <div className="coef-list">
              {pCoefs.map((c) => (
                <div key={c.term} className="coef-item">
                  <span>{c.term}</span>
                  <span style={{ color: c.estimate >= 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)' }}>
                    {c.estimate >= 0 ? '+' : ''}{c.estimate.toFixed(3)}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.74rem', color: 'var(--accent-emerald)', fontFamily: 'var(--font-mono)', marginBottom: '0.45rem' }}>
              Occupancy (ψ) Covariates
            </div>
            <div className="coef-list">
              {psiCoefs.map((c) => (
                <div key={c.term} className="coef-item">
                  <span>{c.term}</span>
                  <span style={{ color: c.estimate >= 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)' }}>
                    {c.estimate >= 0 ? '+' : ''}{c.estimate.toFixed(3)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
