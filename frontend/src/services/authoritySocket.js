// Reusable WebSocket client for optional backend authority stream.
// Target endpoint configured via VITE_AUTHORITY_WS_URL (none by default).
// Fails gracefully when the endpoint is absent without noisy console errors.

const DEFAULT_WS_URL = (import.meta.env.VITE_AUTHORITY_WS_URL || '').trim();

export function createAuthoritySocket({
  url = DEFAULT_WS_URL,
  onStatusChange,
  onMessage,
} = {}) {
  let ws = null;
  let closedManually = false;
  let retryTimeout = null;
  let attempts = 0;
  const MAX_AUTO_ATTEMPTS = 1; // Do not spam reconnects when backend WS is not implemented

  const emitStatus = (status, detail = '') => {
    if (onStatusChange) onStatusChange({ status, detail, url });
  };

  const connect = () => {
    if (!url) {
      emitStatus('unavailable', 'Authority stream not configured; using Local Simulation');
      return;
    }
    if (typeof window === 'undefined' || !('WebSocket' in window)) {
      emitStatus('unavailable', 'WebSocket API unsupported in this browser');
      return;
    }
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    closedManually = false;
    emitStatus('connecting', `Probing ${url}...`);

    try {
      ws = new WebSocket(url);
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
        emitStatus('unavailable', 'Authority endpoint not active; using Local Simulation');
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
