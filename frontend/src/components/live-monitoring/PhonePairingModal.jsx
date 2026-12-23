import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { apiUrl, getAuthHeaders } from '../../api/client';

export default function PhonePairingModal({
  isOpen,
  onClose,
  onSessionCreated,
  phoneStatus,
  activeCode,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [session, setSession] = useState(null);
  const [selectedIp, setSelectedIp] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);

  const createSession = async () => {
    setLoading(true);
    setError('');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(apiUrl('/monitoring/pair/create'), { method: 'POST', headers });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      setSession(data);
      const ips = data.lan_ips || [];
      setSelectedIp(ips[0] || window.location.hostname);
      setSecondsLeft(data.expires_in_sec || 900);
      if (onSessionCreated) {
        onSessionCreated(data.code);
      }
    } catch (err) {
      setError(`Failed to create pairing session: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    if (!session && !activeCode) {
      createSession();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, secondsLeft]);

  if (!isOpen) return null;

  const port = window.location.port ? `:${window.location.port}` : '';
  const code = session?.code || activeCode || '';
  const host = selectedIp || (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' ? window.location.hostname : '');
  const mobileUrl = code && host
    ? `https://${host}${port}/mobile-camera?code=${code}`
    : '';

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="gpi-modal-backdrop" role="dialog" aria-modal="true" aria-label="Connect Phone Camera">
      <div className="gpi-modal-card">
        <div className="gpi-modal-header">
          <div>
            <span className="eyebrow">MOBILE EDGE SENSOR</span>
            <h3>Connect Android Phone Camera</h3>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <p className="gpi-modal-sub">
          Ensure your Android phone and this laptop are on the same Wi-Fi network.
          Scan the QR code in Chrome on your phone or open the URL below.
        </p>

        {loading && <div className="gpi-status-banner">Generating pairing session...</div>}
        {error && <div className="gpi-status-banner is-error">{error}</div>}

        {code && (
          <div className="gpi-pair-grid">
            <div className="gpi-qr-box">
              {mobileUrl && (
                <QRCodeSVG
                  value={mobileUrl}
                  size={176}
                  bgColor="#0b131e"
                  fgColor="#34d399"
                  level="M"
                />
              )}
              <span className="gpi-pair-status">
                Status: <strong>{phoneStatus || 'WAITING'}</strong>
              </span>
            </div>

            <div className="gpi-pair-details">
              <div className="gpi-pair-code-row">
                <span className="label">PAIRING CODE</span>
                <div className="gpi-pair-code">{code}</div>
                <span className="expiry">Expires in {mins}:{secs}</span>
              </div>

              {session?.lan_ips?.length > 0 && (
                <label className="gpi-field-label">
                  Laptop Wi-Fi IP Address
                  <select
                    value={selectedIp}
                    onChange={(e) => setSelectedIp(e.target.value)}
                    className="gpi-select"
                  >
                    {session.lan_ips.map((ip) => (
                      <option key={ip} value={ip}>
                        {ip}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="gpi-url-box">
                <span className="label">MOBILE URL</span>
                <code>{mobileUrl}</code>
              </div>

              <div className="gpi-https-note">
                <strong>Trusted LAN HTTPS:</strong> Android Chrome requires HTTPS for{' '}
                <code>getUserMedia()</code>. To trust this laptop&apos;s local dev certificate on Android
                without security warnings,{' '}
                <a href={apiUrl('/monitoring/ca-cert')} download="gpi-local-ca.crt" style={{ color: 'var(--accent-emerald)', textDecoration: 'underline' }}>
                  download gpi-local-ca.crt
                </a>{' '}
                and install it via <em>Settings &rarr; Security &rarr; Install CA certificate</em>.
              </div>

              <div className="gpi-modal-actions">
                <button type="button" className="btn btn-secondary btn-sm" onClick={createSession} disabled={loading}>
                  Regenerate Code
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
