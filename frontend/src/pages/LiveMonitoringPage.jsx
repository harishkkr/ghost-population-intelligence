import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Mic, ShieldCheck, Radio, Smartphone, Cpu } from 'lucide-react';
import LiveCameraPanel from '../components/live-monitoring/LiveCameraPanel';
import LiveMicrophonePanel from '../components/live-monitoring/LiveMicrophonePanel';
import LiveSensorNetworkPanel from '../components/live-monitoring/LiveSensorNetworkPanel';
import PhonePairingModal from '../components/live-monitoring/PhonePairingModal';
import Card from '../components/ui/Card';
import { EmptyState, ErrorState } from '../components/ui/StateBanner';
import { apiUrl, wsUrl } from '../api/client';

export default function LiveMonitoringPage() {
  const [statusData, setStatusData] = useState(null);
  const [statusError, setStatusError] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [detections, setDetections] = useState([]);
  const [audioEvents, setAudioEvents] = useState([]);
  const [activityLog, setActivityLog] = useState([]);
  const [pairModalOpen, setPairModalOpen] = useState(false);
  const [pairCode, setPairCode] = useState('');
  const [phoneStatus, setPhoneStatus] = useState('DISCONNECTED');
  const [externalPhoneFrame, setExternalPhoneFrame] = useState(null);
  const [liveTelemetry, setLiveTelemetry] = useState({
    detectedCount: 0,
    trackedCount: 0,
    speciesList: [],
    highestConfidence: null,
    lastDetectionTime: null,
    inferenceMs: null,
  });
  const viewerWsRef = useRef(null);
  const trackSeenRef = useRef(new Map());

  useEffect(() => {
    let cancelled = false;
    fetch(apiUrl('/monitoring/status'))
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!cancelled) setStatusData(data);
      })
      .catch((err) => {
        if (!cancelled) setStatusError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const pushActivity = useCallback((source, message, tone = 'cyan') => {
    setActivityLog((prev) => [
      {
        id: `LOG-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
        timestamp: new Date().toISOString().slice(11, 19),
        source,
        message,
        tone,
      },
      ...prev.slice(0, 24),
    ]);
  }, []);

  const handleDetectionResult = useCallback(
    (res) => {
      const list = res?.detections ?? [];
      const speciesSet = new Set(list.map((d) => d.species));
      const trackedSet = new Set(
        list.filter((d) => d.track_id !== null && d.track_id !== undefined).map((d) => d.track_id)
      );
      const maxConf =
        list.length > 0 ? Math.max(...list.map((d) => Number(d.confidence || 0))) : null;

      setLiveTelemetry((prev) => ({
        detectedCount: list.length,
        trackedCount: trackedSet.size,
        speciesList: Array.from(speciesSet),
        highestConfidence: maxConf,
        lastDetectionTime: list.length > 0 ? res.timestamp : prev.lastDetectionTime,
        inferenceMs: typeof res?.inference_ms === 'number' ? res.inference_ms : prev.inferenceMs,
      }));

      if (list.length > 0) {
        const nowMs = Date.now();
        const fresh = [];
        list.forEach((d) => {
          if (d.track_id !== null && d.track_id !== undefined) {
            const key = `${d.camera_id}:${d.species}:${d.track_id}`;
            const prevTime = trackSeenRef.current.get(key) || 0;
            if (nowMs - prevTime < 10000) return; // deduplicate same tracked animal for 10s
            trackSeenRef.current.set(key, nowMs);
          }
          fresh.push(d);
        });

        if (fresh.length > 0) {
          setDetections((prev) => [...fresh, ...prev].slice(0, 30));
          fresh.forEach((d) => {
            const idTag = d.track_id != null ? ` #${d.track_id}` : '';
            pushActivity(
              'VISION AI',
              `${d.species}${idTag} (${(d.confidence * 100).toFixed(0)}%) on ${d.camera_id}`,
              'emerald'
            );
          });
        }
      }
    },
    [pushActivity]
  );

  const handleAudioResult = useCallback(
    (res) => {
      if (res?.classifications?.length > 0) {
        setAudioEvents((prev) => [...res.classifications, ...prev].slice(0, 30));
      }
    },
    []
  );

  useEffect(() => {
    if (!pairCode) return undefined;
    const socketUrl = wsUrl(`/ws/monitoring?code=${encodeURIComponent(pairCode)}`);
    const ws = new WebSocket(socketUrl);
    viewerWsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'phone_status') {
          setPhoneStatus(msg.status || 'DISCONNECTED');
          pushActivity('PHONE CAM', `Phone session ${pairCode}: ${msg.status}`, msg.status === 'CONNECTED' ? 'emerald' : 'amber');
        } else if (msg.type === 'phone_frame') {
          setPhoneStatus('CONNECTED');
          setExternalPhoneFrame(msg);
          handleDetectionResult(msg);
        }
      } catch {
        // ignore malformed frames
      }
    };

    ws.onclose = () => {
      setPhoneStatus((prev) => (prev === 'CONNECTED' ? 'DISCONNECTED' : prev));
    };

    return () => {
      ws.close();
      viewerWsRef.current = null;
    };
  }, [pairCode, handleDetectionResult, pushActivity]);

  const overallStatus =
    cameraActive && micActive
      ? 'VISUAL + ACOUSTIC ACTIVE'
      : cameraActive
        ? 'CAMERA ACTIVE'
        : micActive
          ? 'MICROPHONE ACTIVE'
          : 'STANDBY (AWAITING USER PERMISSION)';

  return (
    <main className="gpi-cmd-page ui-interactive">
      {/* TOP: Live Surveillance Header & System Status */}
      <header className="gpi-cmd-topbar glass-card">
        <div className="gpi-cmd-title-group">
          <div className="gpi-cmd-badges">
            <span className="badge badge-emerald">
              <ShieldCheck size={11} style={{ marginRight: '0.3rem', verticalAlign: '-1px' }} />
              PERMISSION-GATED HARDWARE
            </span>
            <span className="badge badge-cyan">
              <Radio size={11} style={{ marginRight: '0.3rem', verticalAlign: '-1px' }} />
              {overallStatus}
            </span>
          </div>
          <h1 className="gpi-cmd-heading">LIVE WILDLIFE SURVEILLANCE</h1>
          <div className="gpi-cmd-subtitle" style={{ color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
            Real-time visual and acoustic intelligence for wildlife monitoring.
          </div>
        </div>

        <div className="gpi-cmd-controls">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setPairModalOpen(true)}
          >
            <Smartphone size={14} style={{ marginRight: '0.35rem' }} />
            CONNECT PHONE CAMERA
          </button>
          <div className="gpi-live-status-pill">
            <Smartphone size={14} style={{ color: phoneStatus === 'CONNECTED' ? 'var(--accent-emerald)' : 'var(--text-muted)' }} />
            <span>Phone: {phoneStatus}</span>
          </div>
          <div className="gpi-live-status-pill">
            <Camera size={14} style={{ color: cameraActive ? 'var(--accent-emerald)' : 'var(--text-muted)' }} />
            <span>Local Cam: {cameraActive ? 'ON' : 'OFF'}</span>
          </div>
          <div className="gpi-live-status-pill">
            <Mic size={14} style={{ color: micActive ? 'var(--accent-emerald)' : 'var(--text-muted)' }} />
            <span>Mic: {micActive ? 'ON' : 'OFF'}</span>
          </div>
          <div className="gpi-live-status-pill">
            <Cpu size={14} style={{ color: statusData?.vision?.available ? 'var(--accent-emerald)' : 'var(--accent-amber)' }} />
            <span>YOLO: {statusData?.vision?.available ? 'READY' : 'OFFLINE'}</span>
          </div>
        </div>
      </header>

      {statusError && (
        <ErrorState
          title="Monitoring Backend Status"
          message={`Backend /api/monitoring/status unavailable (${statusError}). Local webcam & microphone previews still work.`}
        />
      )}

      {/* MIDDLE: Large Camera Preview (Left) + Live Microphone Visualizer (Right) */}
      <section className="gpi-live-middle-grid" aria-label="Live Camera and Microphone Streams">
        <LiveCameraPanel
          visionStatus={statusData?.vision}
          onDetectionResult={handleDetectionResult}
          externalPhoneFrame={externalPhoneFrame}
          phoneStatus={phoneStatus}
          onOpenPhonePair={() => setPairModalOpen(true)}
          onCameraActiveChange={(active) => {
            setCameraActive(active);
            pushActivity('CAMERA', active ? 'Webcam stream started by operator' : 'Webcam stream stopped', active ? 'emerald' : 'amber');
          }}
        />

        <LiveMicrophonePanel
          audioStatus={statusData?.audio}
          onAudioResult={handleAudioResult}
          onMicActiveChange={(active) => {
            setMicActive(active);
            pushActivity('MICROPHONE', active ? 'Microphone listening started by operator' : 'Microphone listening stopped', active ? 'emerald' : 'amber');
          }}
        />
      </section>

      {/* BOTTOM: Detections, Live Telemetry, Bioacoustic History, Sensor Network & Activity */}
      <section className="gpi-live-bottom-grid" aria-label="Detections and Sensor Network">
        <Card eyebrow="REAL-TIME YOLO TELEMETRY" title="Live Detection Summary">
          <div className="gpi-live-sensor-grid">
            <div className="gpi-live-status-pill">
              <span>Detected Now: <strong>{liveTelemetry.detectedCount}</strong></span>
            </div>
            <div className="gpi-live-status-pill">
              <span>Tracked (ByteTrack): <strong>{liveTelemetry.trackedCount}</strong></span>
            </div>
            <div className="gpi-live-status-pill">
              <span>
                Highest Conf:{' '}
                <strong>
                  {liveTelemetry.highestConfidence !== null
                    ? `${(liveTelemetry.highestConfidence * 100).toFixed(1)}%`
                    : '—'}
                </strong>
              </span>
            </div>
            <div className="gpi-live-status-pill">
              <span>
                Inference:{' '}
                <strong>
                  {liveTelemetry.inferenceMs !== null ? `${liveTelemetry.inferenceMs} ms` : '—'}
                </strong>
              </span>
            </div>
          </div>
          <div className="gpi-ai-note">
            <div>
              <strong>Active Species:</strong>{' '}
              {liveTelemetry.speciesList.length > 0 ? liveTelemetry.speciesList.join(', ') : 'None in current frame'}
            </div>
            <div style={{ marginTop: '0.25rem', color: 'var(--text-muted)' }}>
              <strong>Last Detection:</strong>{' '}
              {liveTelemetry.lastDetectionTime ? `${liveTelemetry.lastDetectionTime.slice(11, 19)} UTC` : '—'}
            </div>
          </div>
        </Card>

        <Card eyebrow="YOLO LIGHTWEIGHT VISION" title={`AI Wildlife Detection Events (${detections.length})`}>
          {detections.length === 0 ? (
            <EmptyState
              message={
                statusData?.vision?.available
                  ? 'No wildlife detections recorded in this session yet.'
                  : 'AI ENGINE OFFLINE (OpenCV/YOLO not installed). No fake detections are generated.'
              }
            />
          ) : (
            <div className="data-table-wrap" style={{ maxHeight: '240px' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Species</th>
                    <th>Track</th>
                    <th>Confidence</th>
                    <th>Camera</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {detections.map((d, idx) => (
                    <tr key={`${d.timestamp}-${idx}`} style={{ cursor: 'default' }}>
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 500 }}>{d.species}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>
                        {d.track_id != null ? `#${d.track_id}` : '—'}
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-emerald)' }}>
                        {(d.confidence * 100).toFixed(1)}%
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{d.camera_id}</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{d.timestamp.slice(11, 19)} UTC</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card eyebrow="YAMNET / BIRDNET BIOACOUSTICS" title={`Audio Event History (${audioEvents.length})`}>
          {audioEvents.length === 0 ? (
            <EmptyState
              message={
                statusData?.audio?.available
                  ? 'No bioacoustic classifications recorded yet.'
                  : 'AI AUDIO ENGINE UNAVAILABLE (YAMNet/BirdNET not installed). Live waveform & spectrum work locally.'
              }
            />
          ) : (
            <div className="data-table-wrap" style={{ maxHeight: '240px' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Confidence</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {audioEvents.map((ev, idx) => (
                    <tr key={`${ev.timestamp}-${idx}`} style={{ cursor: 'default' }}>
                      <td>{ev.label}</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{(ev.confidence * 100).toFixed(1)}%</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{ev.timestamp.slice(11, 19)} UTC</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <LiveSensorNetworkPanel mqttStatus={statusData?.mqtt} />

        <Card eyebrow="AI ENGINE DIAGNOSTICS" title="Model & Capability Status">
          <div className="gpi-live-sensor-grid">
            <div className="gpi-live-status-pill">
              <span>Vision AI: {statusData?.vision?.available ? 'ONLINE' : 'AI ENGINE OFFLINE'}</span>
            </div>
            <div className="gpi-live-status-pill">
              <span>Audio AI: {statusData?.audio?.available ? 'ONLINE' : 'UNAVAILABLE'}</span>
            </div>
          </div>
          <div className="gpi-ai-note">
            <div>
              <strong>Vision Model:</strong> {statusData?.vision?.model_name || 'Not loaded'}
              {statusData?.vision?.using_custom_wildlife_model ? ' (Custom Wildlife Weights)' : ''}
            </div>
            <div style={{ marginTop: '0.25rem', color: 'var(--text-muted)' }}>
              {statusData?.vision?.reason || 'Set WILDLIFE_MODEL_PATH and install ultralytics + opencv-python to enable YOLO inference.'}
            </div>
            <div style={{ marginTop: '0.35rem', color: 'var(--text-muted)' }}>
              <strong>Bioacoustics:</strong> {statusData?.audio?.reason || 'Local Web Audio waveform & spectrum active.'}
            </div>
          </div>
        </Card>

        <Card eyebrow="SESSION LOG" title={`Recent Monitoring Activity (${activityLog.length})`}>
          {activityLog.length === 0 ? (
            <EmptyState message="Start the camera or microphone above to record session activity." />
          ) : (
            <div className="gpi-audit-list" style={{ maxHeight: '240px' }}>
              {activityLog.map((item) => (
                <div key={item.id} className="gpi-audit-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>
                    <span className={`badge badge-${item.tone}`}>{item.source}</span>
                    <span style={{ color: 'var(--text-muted)' }}>{item.timestamp} UTC</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>{item.message}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </section>

      <PhonePairingModal
        isOpen={pairModalOpen}
        onClose={() => setPairModalOpen(false)}
        activeCode={pairCode}
        phoneStatus={phoneStatus}
        onSessionCreated={(code) => {
          setPairCode(code);
          setPhoneStatus('WAITING');
          pushActivity('PHONE PAIR', `Created pairing session ${code}`, 'cyan');
        }}
      />
    </main>
  );
}
