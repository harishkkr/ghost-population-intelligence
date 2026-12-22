import React from 'react';
import { Cpu } from 'lucide-react';
import Card from '../ui/Card';
import { SIM_TAG } from '../../services/SimulationEngine';

export default function SensorNetworkHealthPanel({ hardwareNodes = [] }) {
  return (
    <Card
      eyebrow={SIM_TAG}
      title="Simulated Sensor & Gateway Hardware"
      className="gpi-cmd-panel"
    >
      <div className="gpi-hw-grid-6">
        {hardwareNodes.map((node) => (
          <div key={node.id} className="gpi-hw-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Cpu size={13} style={{ color: 'var(--accent-cyan)' }} />
                {node.label}
              </span>
              <span className="badge badge-emerald">DEMO ONLINE</span>
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              {node.online}/{node.total} active · Battery {node.battery}% · Signal {node.signal}%
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: 'var(--accent-cyan)', marginTop: '0.2rem' }}>
              Heartbeat: {node.heartbeat.slice(11, 19)} UTC
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
