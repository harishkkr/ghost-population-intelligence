// Reusable WebSocket client for Command Center backend authority stream.
// Connects to /ws/authority (via Vite proxy locally or VITE_API_BASE_URL in production).
// Fails gracefully when the backend is offline without aggressive reconnect loops.

import { wsUrl } from '../api/client';

export function createAuthoritySocket({
  url,
  onStatusChange,
  onMessage,
} = {}) {
  const targetUrl = url || (import.meta.env.VITE_AUTHORITY_WS_URL || '').trim() || wsUrl('/ws/authority');
  let ws = null;
  let closedManually = false;
  let retryTimeout = null;
  let attempts = 0;
  const MAX_AUTO_ATTEMPTS = 1;

  const emitStatus = (status, detail = '') => {
    if (onStatusChange) onStatusChange({ status, detail, url: targetUrl });
  };

  const connect = () => {
    if (typeof window === 'undefined' || !('WebSocket' in window)) {
      emitStatus('unavailable', 'WebSocket API unsupported in this browser');
      return;
    }
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    closedManually = false;
    emitStatus('connecting', `Connecting to ${targetUrl}...`);

    try {
      ws = new WebSocket(targetUrl);
    } catch (err) {
      emitStatus('unavailable', String(err));
      return;
    }

    ws.onopen = () => {
      attempts = 0;
      emitStatus('connected', 'Live authority stream connected');
    };

    ws.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data);
        if (onMessage) onMessage(parsed);
      } catch {
        // Ignore malformed non-JSON frames safely
      }
    };

    ws.onerror = () => {
      // Errors are followed by onclose; keep silent to avoid noisy console loops
    };

    ws.onclose = () => {
      ws = null;
      if (closedManually) {
        emitStatus('disconnected', 'Closed by operator');
        return;
      }
      if (attempts < MAX_AUTO_ATTEMPTS) {
        attempts += 1;
        emitStatus('unavailable', 'Backend WebSocket unavailable; using Local Simulation');
      } else {
        emitStatus('unavailable', 'Endpoint unavailable; Local Simulation active');
      }
    };
  };

  const disconnect = () => {
    closedManually = true;
    if (retryTimeout) {
      clearTimeout(retryTimeout);
      retryTimeout = null;
    }
    if (ws) {
      try {
        ws.close();
      } catch {
        // ignore close errors
      }
      ws = null;
    }
    emitStatus('disconnected', 'Disconnected');
  };

  return { connect, disconnect };
}
