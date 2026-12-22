import React, { useMemo, useState } from 'react';
import { Volume2 } from 'lucide-react';
import Card from '../ui/Card';
import { RESERVE_SPECIES, SIM_TAG } from '../../services/SimulationEngine';

const BAR_COUNT = 28;

export default function BioacousticSpectrumPanel({
  acousticEvent,
  selectedSpeciesId,
  onSelectSpecies,
  muted,
  reducedMotion = false,
}) {
  const [previewMsg, setPreviewMsg] = useState('');

  const activeSpecies =
    RESERVE_SPECIES.find((s) => s.id === selectedSpeciesId) ??
    RESERVE_SPECIES.find((s) => s.id === acousticEvent?.speciesId) ??
    RESERVE_SPECIES[0];

  const bars = useMemo(() => {
    const baseSeed = activeSpecies.freqHz + (acousticEvent?.intensityDb ?? 75);
    return Array.from({ length: BAR_COUNT }, (_, i) => {
      const env = Math.sin((i / (BAR_COUNT - 1)) * Math.PI);
      const wave = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.65 + baseSeed * 0.1));
      const heightPct = Math.round(18 + env * wave * 78);
      return {
        idx: i,
        heightPct,
        delay: `${(i * 0.045).toFixed(2)}s`,
      };
    });
  }, [activeSpecies.freqHz, acousticEvent?.intensityDb]);

  // Explicit user-triggered synthesized acoustic preview (never autoplays)
  const playSampleTone = () => {
    if (muted) {
      setPreviewMsg('Audio muted in Alert controls.');
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = activeSpecies.freqHz < 80 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(Math.max(55, Math.min(1800, activeSpecies.freqHz)), ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
      setPreviewMsg(`Synthesized ${activeSpecies.name} cue (${activeSpecies.freqHz} Hz)`);
    } catch {
      setPreviewMsg('Web Audio unavailable in this browser.');
    }
  };

  const sev = acousticEvent?.severity ?? 'advisory';
  const sevBadge =
    sev === 'critical' ? 'badge-rose' : sev === 'warning' ? 'badge-amber' : 'badge-cyan';

  return (
    <Card
      eyebrow={SIM_TAG}
      title="Bioacoustic Spectrum Visualizer"
      className="gpi-cmd-panel"
    >
      <div className="gpi-bio-header">
        <select
          value={activeSpecies.id}
          onChange={(e) => onSelectSpecies(e.target.value)}
          className="gpi-select"
          aria-label="Select wildlife species acoustic signature"
        >
          {RESERVE_SPECIES.map((sp) => (
            <option key={sp.id} value={sp.id}>
              {sp.name} ({sp.freqHz} Hz)
            </option>
          ))}
        </select>

        <button type="button" className="gpi-icon-btn" onClick={playSampleTone}>
          <Volume2 size={14} /> Preview Tone
        </button>
      </div>

      {/* 28 animated CSS waveform bars */}
      <div className="gpi-waveform-stage" aria-label="28-band simulated acoustic spectrum">
        {bars.map((b) => (
          <div
            key={b.idx}
            className={`gpi-wave-bar ${reducedMotion ? '' : 'animate'}`}
            style={{
              height: `${b.heightPct}%`,
              animationDelay: b.delay,
              background:
                sev === 'critical'
                  ? 'linear-gradient(180deg, #ff5b6e, #f5a623)'
                  : sev === 'warning'
                    ? 'linear-gradient(180deg, #f5a623, #67d4ff)'
                    : 'linear-gradient(180deg, #4ef2b2, #67d4ff)',
            }}
          />
        ))}
      </div>

      <div className="gpi-bio-metrics">
        <div>
          <div className="kpi-label">Simulated Event</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}>
            {acousticEvent?.category ?? activeSpecies.defaultCategory}
          </div>
        </div>
        <div>
          <div className="kpi-label">Peak Freq</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--accent-cyan)' }}>
            {acousticEvent?.freqHz ?? activeSpecies.freqHz} Hz ({acousticEvent?.freqRange ?? 'Band'})
          </div>
        </div>
        <div>
          <div className="kpi-label">Intensity / Conf</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--accent-emerald)' }}>
            {acousticEvent?.intensityDb ?? 76} dB · {acousticEvent?.confidence ?? 80}%
          </div>
        </div>
        <div>
          <div className="kpi-label">Severity</div>
          <span className={`badge ${sevBadge}`}>{sev.toUpperCase()}</span>
        </div>
      </div>

      {previewMsg && (
        <div style={{ marginTop: '0.5rem', fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
          {previewMsg}
        </div>
      )}
    </Card>
  );
}
