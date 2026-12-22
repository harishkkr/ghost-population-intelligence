import React from 'react';
import { AlertTriangle, Loader2, Inbox } from 'lucide-react';

export function LoadingState({ message = 'Loading ecological intelligence data...' }) {
  return (
    <div className="glass-card gpi-state-banner" role="status">
      <Loader2 size={18} className="gpi-spin" />
      <span>{message}</span>
    </div>
  );
}

export function ErrorState({ title = 'API Connection Notice', message }) {
  return (
    <div
      className="glass-card gpi-state-banner gpi-state-error"
      role="alert"
    >
      <AlertTriangle size={18} />
      <div>
        <strong>{title}:</strong> {message}
      </div>
    </div>
  );
}

export function EmptyState({ message = 'No matching ecological records found.' }) {
  return (
    <div className="glass-card gpi-state-banner">
      <Inbox size={18} />
      <span>{message}</span>
    </div>
  );
}
