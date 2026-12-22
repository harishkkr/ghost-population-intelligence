import React, { useState } from 'react';
import { ShieldAlert, Send, Radio, CheckCircle2, XCircle, Check } from 'lucide-react';
import Card from '../ui/Card';
import { SIM_TAG } from '../../services/SimulationEngine';

const ACTIONS = [
  { id: 'dispatch_ranger', label: 'Dispatch Ranger', icon: Send, tone: 'primary', alertState: 'acknowledged' },
  { id: 'broadcast_advisory', label: 'Broadcast Village Advisory', icon: Radio, tone: 'amber', alertState: null },
  { id: 'acoustic_deterrent', label: 'Activate Acoustic Deterrent (Sim)', icon: ShieldAlert, tone: 'rose', alertState: null },
  { id: 'acknowledge', label: 'Acknowledge Incident', icon: Check, tone: 'secondary', alertState: 'acknowledged' },
  { id: 'false_alarm', label: 'Mark False Alarm', icon: XCircle, tone: 'secondary', alertState: 'false_alarm' },
  { id: 'resolve', label: 'Resolve Incident', icon: CheckCircle2, tone: 'primary', alertState: 'resolved' },
];

export default function HumanActionCenter({
  selectedAlert,
  auditLog = [],
  onExecuteAction,
}) {
  const [pendingAction, setPendingAction] = useState(null);

  const confirmAction = () => {
    if (!pendingAction) return;
    onExecuteAction(pendingAction, selectedAlert);
    setPendingAction(null);
  };

  return (
    <Card
      eyebrow={`${SIM_TAG} · DEMO OPERATOR`}
      title="Human-in-the-Loop Action Center"
      className="gpi-cmd-panel"
    >
      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.75rem', fontFamily: 'var(--font-mono)' }}>
        Target Incident:{' '}
        <strong style={{ color: 'var(--text-primary)' }}>
          {selectedAlert ? `${selectedAlert.id} (${selectedAlert.speciesName} · ${selectedAlert.sectorId})` : 'Reserve-Wide Advisory'}
        </strong>
      </div>

      <div className="gpi-action-grid">
        {ACTIONS.map((act) => {
          const Icon = act.icon;
          return (
            <button
              key={act.id}
              type="button"
              className={`gpi-action-btn gpi-action-${act.tone}`}
              onClick={() => setPendingAction(act)}
            >
              <Icon size={14} />
              <span>{act.label}</span>
            </button>
          );
        })}
      </div>

      {/* Explicit Operator Confirmation Dialog */}
      {pendingAction && (
        <div className="gpi-confirm-box" role="alertdialog" aria-label="Confirm demonstration action">
          <div className="kpi-label" style={{ color: 'var(--accent-amber)' }}>
            Confirm Demonstration Action (No External Command Sent)
          </div>
          <p style={{ fontSize: '0.84rem', margin: '0.35rem 0 0.75rem' }}>
            Execute <strong>{pendingAction.label}</strong> as <code>DEMO OPERATOR</code> for{' '}
            <strong>{selectedAlert ? selectedAlert.id : 'Reserve-Wide'}</strong>?
          </p>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" className="gpi-btn gpi-btn-primary" onClick={confirmAction}>
              Confirm Action
            </button>
            <button type="button" className="gpi-btn gpi-btn-secondary" onClick={() => setPendingAction(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="kpi-label" style={{ marginTop: '1rem', marginBottom: '0.45rem' }}>
        Operator Audit Timeline ({auditLog.length})
      </div>
      <div className="gpi-audit-list">
        {auditLog.length === 0 ? (
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            No operator actions recorded in this session yet.
          </div>
        ) : (
          auditLog.map((entry) => (
            <div key={entry.id} className="gpi-audit-item">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>
                <span style={{ color: 'var(--accent-emerald)' }}>{entry.operator}</span>
                <span style={{ color: 'var(--text-muted)' }}>{entry.timestamp.slice(11, 19)} UTC</span>
              </div>
              <div style={{ fontSize: '0.8rem', marginTop: '0.2rem' }}>
                <strong>{entry.actionLabel}</strong> · {entry.target}
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: 'var(--accent-amber)' }}>
                {entry.status} · SIMULATED DEMO
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
