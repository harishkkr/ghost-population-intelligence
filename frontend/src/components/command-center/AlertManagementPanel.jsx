import React, { useEffect, useRef, useState } from 'react';
import { Bell, Check, Volume2, VolumeX, XCircle, CheckCircle2 } from 'lucide-react';
import Card from '../ui/Card';
import { SIM_TAG } from '../../services/SimulationEngine';

function playAlertChime(severity) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const freqs = severity === 'critical' ? [880, 660, 880] : [520, 640];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = severity === 'critical' ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.14);
      gain.gain.setValueAtTime(0.05, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.13);
    });
  } catch {
    // Web Audio not available
  }
}

export default function AlertManagementPanel({
  alerts = [],
  tracks = [],
  selectedAlertId,
  onSelectAlert,
  onSelectTrack,
  onUpdateAlertState,
  muted,
  onToggleMute,
  userInteracted,
}) {
  const [tab, setTab] = useState('active');
  const prevTopIdRef = useRef(alerts[0]?.id);

  // Play synthesized alert tone ONLY after explicit user interaction and when unmuted
  useEffect(() => {
    const top = alerts[0];
    if (!top) return;
    if (top.id !== prevTopIdRef.current) {
      prevTopIdRef.current = top.id;
      if (userInteracted && !muted && (top.severity === 'critical' || top.severity === 'warning')) {
        playAlertChime(top.severity);
      }
    }
  }, [alerts, muted, userInteracted]);

  const activeAlerts = alerts.filter((a) => a.state === 'open' || a.state === 'acknowledged');
  const historyAlerts = alerts.filter((a) => a.state === 'resolved' || a.state === 'false_alarm');
  const shown = tab === 'active' ? activeAlerts : historyAlerts;

  return (
    <Card
      eyebrow={SIM_TAG}
      title="Live Intelligence Feed & Alerts"
      className="gpi-cmd-panel gpi-feed-card"
    >
      <div className="gpi-alert-toolbar">
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button
            type="button"
            className={`region-btn ${tab === 'active' ? 'active' : ''}`}
            onClick={() => setTab('active')}
          >
            <Bell size={12} style={{ marginRight: '0.3rem', verticalAlign: '-1px' }} />
            Active ({activeAlerts.length})
          </button>
          <button
            type="button"
            className={`region-btn ${tab === 'history' ? 'active' : ''}`}
            onClick={() => setTab('history')}
          >
            History ({historyAlerts.length})
          </button>
        </div>

        <button
          type="button"
          className="gpi-icon-btn"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute alert audio' : 'Mute alert audio'}
          title={muted ? 'Unmute alert audio' : 'Mute alert audio'}
        >
          {muted ? <VolumeX size={14} /> : <Volume2 size={14} style={{ color: 'var(--accent-emerald)' }} />}
          <span>{muted ? 'Muted' : 'Audio On'}</span>
        </button>
      </div>

      <div className="gpi-alert-list">
        {shown.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem', padding: '1rem 0' }}>
            {tab === 'active' ? 'No active simulated alerts.' : 'No resolved or false-alarm history yet.'}
          </div>
        ) : (
          shown.map((a) => {
            const sevClass =
              a.severity === 'critical'
                ? 'badge-rose'
                : a.severity === 'warning'
                  ? 'badge-amber'
                  : 'badge-cyan';
            const isSelected = a.id === selectedAlertId;
            return (
              <div
                key={a.id}
                className={`gpi-alert-card ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelectAlert(a)}
              >
                <div className="gpi-alert-top">
                  <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className={`badge ${sevClass}`}>{a.severity.toUpperCase()}</span>
                    {a.count > 1 && <span className="badge badge-cyan">×{a.count} grouped</span>}
                    <span className="badge badge-amber">SIMULATED DEMO</span>
                  </div>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                    {a.timestamp.slice(11, 19)} UTC
                  </span>
                </div>

                <div style={{ fontWeight: 500, fontSize: '0.88rem', marginTop: '0.35rem' }}>
                  {a.speciesName} — {a.title}
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                  {a.sectorId} · {a.source} · Conf {a.confidence}% · State: {a.state.toUpperCase()}
                </div>

                {tab === 'active' && (
                  <div className="gpi-alert-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="gpi-mini-btn"
                      onClick={() => onUpdateAlertState(a.id, 'acknowledged')}
                    >
                      <Check size={12} /> Acknowledge
                    </button>
                    <button
                      type="button"
                      className="gpi-mini-btn"
                      onClick={() => onUpdateAlertState(a.id, 'false_alarm')}
                    >
                      <XCircle size={12} /> False Alarm
                    </button>
                    <button
                      type="button"
                      className="gpi-mini-btn gpi-mini-emerald"
                      onClick={() => onUpdateAlertState(a.id, 'resolved')}
                    >
                      <CheckCircle2 size={12} /> Resolve
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Recent Wildlife Detections Feed */}
      <div className="gpi-feed-detections">
        <div className="kpi-label" style={{ marginBottom: '0.45rem' }}>
          Recent Simulated Wildlife Detections ({tracks.length})
        </div>
        <div className="gpi-det-mini-list">
          {tracks.slice(0, 5).map((tr) => (
            <button
              key={tr.id}
              type="button"
              className="gpi-det-mini-row"
              onClick={() => onSelectTrack && onSelectTrack(tr)}
            >
              <span className="gpi-det-dot" style={{ background: tr.color }} />
              <span className="gpi-det-name">{tr.speciesName}</span>
              <span className="gpi-det-meta">{tr.sectorId} · {tr.confidence}%</span>
            </button>
          ))}
        </div>
      </div>
    </Card>
  );
}
