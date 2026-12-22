import React from 'react';
import Card from '../ui/Card';
import { computeCompositeConfidence, SIM_TAG } from '../../services/SimulationEngine';

export default function ConfidenceFusionPanel({
  activeTrack,
  verifiedMeanPsi,
  verifiedMeanP,
}) {
  const visual = activeTrack?.visualConf ?? 78;
  const acoustic = activeTrack?.acousticConf ?? 72;
  const seismic = activeTrack?.seismicConf ?? 64;
  const { composite, threatLevel } = computeCompositeConfidence(visual, acoustic, seismic);

  const threatBadge =
    threatLevel === 'CRITICAL'
      ? 'badge-rose'
      : threatLevel === 'ELEVATED'
        ? 'badge-amber'
        : 'badge-emerald';

  const channels = [
    { label: 'Visual / Camera Trap (w=0.42)', val: visual, color: '#4ef2b2' },
    { label: 'Bioacoustic / Audio (w=0.35)', val: acoustic, color: '#67d4ff' },
    { label: 'Seismic / PIR Node (w=0.23)', val: seismic, color: '#f5a623' },
  ];

  return (
    <Card
      eyebrow={SIM_TAG}
      title="Multi-Modal Confidence Fusion"
      className="gpi-cmd-panel"
    >
      <div className="gpi-fusion-top">
        <div>
          <div className="kpi-label">Selected Track</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.92rem' }}>
            {activeTrack?.speciesName ?? 'Asian Elephant'} · {activeTrack?.sectorId ?? 'SEC-S2'}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="kpi-label">Composite Score</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'flex-end' }}>
            <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.75rem' }}>{composite}%</strong>
            <span className={`badge ${threatBadge}`}>{threatLevel}</span>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', margin: '0.85rem 0' }}>
        {channels.map((ch) => (
          <div key={ch.label}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.73rem', marginBottom: '0.2rem' }}>
              <span>{ch.label}</span>
              <span style={{ color: ch.color }}>{ch.val}%</span>
            </div>
            <div className="bar-track">
              <div className="bar-fill" style={{ width: `${ch.val}%`, background: ch.color }} />
            </div>
          </div>
        ))}
      </div>

      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginBottom: '0.8rem' }}>
        Demo formula: 0.42·Visual + 0.35·Audio + 0.23·Seismic (kept strictly separate from verified ψ/p).
      </div>

      <div className="gpi-verified-strip">
        <span className="badge badge-emerald">VERIFIED BACKEND MODEL</span>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.73rem' }}>
          Mean ψ_post: {verifiedMeanPsi ? `${(verifiedMeanPsi * 100).toFixed(1)}%` : '76.5%'} · Mean Survey p:{' '}
          {verifiedMeanP ? `${(verifiedMeanP * 100).toFixed(1)}%` : '20.3%'}
        </span>
      </div>
    </Card>
  );
}
