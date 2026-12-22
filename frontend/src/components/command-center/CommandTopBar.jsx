import React, { useEffect, useState } from 'react';
import {
  Radio,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Play,
  Pause,
  RotateCcw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import Button from '../ui/Button';

const REGIONS = ['ALL', 'NORTH', 'CENTRAL', 'SOUTH'];

export default function CommandTopBar({
  regionFilter,
  onRegionChange,
  totalSites = 120,
  ghostCount = 184,
  possibleLossCount = 128,
  activeAlertCount = 0,
  sensorGroupCount = 6,
  simRunning,
  onToggleSim,
  onResetSim,
  wsStatus = { status: 'unavailable', detail: '' },
}) {
  const [clock, setClock] = useState(() => new Date().toISOString().slice(11, 19));

  useEffect(() => {
    const id = setInterval(() => {
      setClock(new Date().toISOString().slice(11, 19));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const isWsConnected = wsStatus.status === 'connected';

  return (
    <header className="gpi-cmd-header-wrap" aria-label="Forest Operations Command Header">
      <section className="gpi-cmd-topbar glass-card">
        <div className="gpi-cmd-title-group">
          <div className="gpi-cmd-badges">
            <span className="badge badge-emerald">
              <ShieldCheck size={11} style={{ marginRight: '0.3rem', verticalAlign: '-1px' }} />
              VERIFIED DATA · LABEL-FREE
            </span>
            <span className="badge badge-amber">
              <AlertTriangle size={11} style={{ marginRight: '0.3rem', verticalAlign: '-1px' }} />
              SIMULATED DEMO — NO LIVE GPS / IOT
            </span>
            <span
              className={`badge ${isWsConnected ? 'badge-emerald' : 'badge-cyan'}`}
              title={wsStatus.detail}
            >
              {isWsConnected ? (
                <Wifi size={11} style={{ marginRight: '0.3rem', verticalAlign: '-1px' }} />
              ) : (
                <WifiOff size={11} style={{ marginRight: '0.3rem', verticalAlign: '-1px' }} />
              )}
              WS: {wsStatus.status.toUpperCase()}
            </span>
          </div>
          <h1 className="gpi-cmd-heading">BEYOND THE CANOPY</h1>
          <div className="gpi-cmd-subtitle">FOREST OPERATIONS COMMAND</div>
        </div>

        <div className="gpi-cmd-controls">
          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            {REGIONS.map((r) => (
              <button
                key={r}
                type="button"
                className={`region-btn ${regionFilter === r ? 'active' : ''}`}
                onClick={() => onRegionChange(r)}
              >
                {r}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '0.35rem' }}>
            <button
              type="button"
              className="gpi-icon-btn"
              onClick={onToggleSim}
              aria-label={simRunning ? 'Pause simulation' : 'Start simulation'}
            >
              {simRunning ? (
                <Pause size={13} style={{ color: 'var(--accent-amber)' }} />
              ) : (
                <Play size={13} style={{ color: 'var(--accent-emerald)' }} />
              )}
              <span>{simRunning ? 'Pause Sim' : 'Start Sim'}</span>
            </button>
            <button
              type="button"
              className="gpi-icon-btn"
              onClick={onResetSim}
              aria-label="Reset simulation"
            >
              <RotateCcw size={13} />
              <span>Reset</span>
            </button>
          </div>

          <div className="gpi-cmd-clock" title="UTC Operational Clock">
            <Clock size={13} style={{ color: 'var(--accent-cyan)' }} />
            <span>{clock} UTC</span>
          </div>

          <Button to="/field-audit" variant="secondary">
            <Radio size={14} /> Audit Ranker
          </Button>
        </div>
      </section>

      {/* Compact KPI Strip */}
      <section className="gpi-cmd-kpi-strip" aria-label="Operational Key Metrics">
        <div className="gpi-kpi-pill">
          <div className="gpi-kpi-top">
            <span className="kpi-label">Monitored Sites</span>
            <span className="gpi-tag-verified">VERIFIED</span>
          </div>
          <div className="gpi-kpi-num">{totalSites}</div>
        </div>

        <div className="gpi-kpi-pill">
          <div className="gpi-kpi-top">
            <span className="kpi-label">Ghost Candidates (W3)</span>
            <span className="gpi-tag-verified">VERIFIED</span>
          </div>
          <div className="gpi-kpi-num" style={{ color: 'var(--accent-amber)' }}>{ghostCount}</div>
        </div>

        <div className="gpi-kpi-pill">
          <div className="gpi-kpi-top">
            <span className="kpi-label">Possible Local Losses</span>
            <span className="gpi-tag-verified">VERIFIED</span>
          </div>
          <div className="gpi-kpi-num" style={{ color: 'var(--accent-rose)' }}>{possibleLossCount}</div>
        </div>

        <div className="gpi-kpi-pill">
          <div className="gpi-kpi-top">
            <span className="kpi-label">Active Sim Alerts</span>
            <span className="gpi-tag-demo">SIMULATED</span>
          </div>
          <div className="gpi-kpi-num" style={{ color: 'var(--accent-cyan)' }}>{activeAlertCount}</div>
        </div>

        <div className="gpi-kpi-pill">
          <div className="gpi-kpi-top">
            <span className="kpi-label">Sensor Groups</span>
            <span className="gpi-tag-demo">SIMULATED</span>
          </div>
          <div className="gpi-kpi-num" style={{ color: 'var(--accent-emerald)' }}>{sensorGroupCount}</div>
        </div>
      </section>
    </header>
  );
}
