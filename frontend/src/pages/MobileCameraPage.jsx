import React, { Component, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiUrl, wsUrl } from '../api/client';

class MobileErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="gpi-mobile-cam-page">
          <div className="gpi-mobile-cam-card">
            <span className="eyebrow">GHOST POPULATION INTELLIGENCE</span>
            <h1>MOBILE WILDLIFE CAMERA</h1>
            <div className="gpi-status-banner is-error">
              Runtime error: {this.state.error?.message || String(this.state.error)}
            </div>
            <button
              type="button"
              className="gpi-btn gpi-btn-primary"
              onClick={() => window.location.reload()}
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function MobileCameraInner() {
  const [searchParams] = useSearchParams();
  const initialCode = (searchParams.get('code') || '').toUpperCase().trim();

  const [code, setCode] = useState(initialCode);
  const [pairValid, setPairValid] = useState(false);
  const [pairStatus, setPairStatus] = useState(initialCode ? 'VERIFYING' : 'UNPAIRED');
  const [pairMessage, setPairMessage] = useState('');
  const [facingMode, setFacingMode] = useState('environment');
  const [cameraState, setCameraState] = useState('CAMERA OFF');
  const [streaming, setStreaming] = useState(false);
  const [wsState, setWsState] = useState('DISCONNECTED');
  const [framesSent, setFramesSent] = useState(0);
  const [lastAck, setLastAck] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const wsRef = useRef(null);
  const intervalRef = useRef(null);
  const opTokenRef = useRef(0);

  const stopCameraTracks = () => {
    opTokenRef.current += 1;
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setStreaming(false);
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setWsState('DISCONNECTED');

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraState('CAMERA OFF');
  };

  useEffect(() => {
    return () => stopCameraTracks();
  }, []);

  const verifyCode = async (targetCode) => {
    const clean = (targetCode || '').toUpperCase().trim();
    if (!clean) {
      setPairValid(false);
      setPairStatus('UNPAIRED');
      setPairMessage('Enter the 6-character pairing code from your laptop.');
      return false;
    }
    setPairStatus('VERIFYING');
    try {
      const res = await fetch(apiUrl(`/monitoring/pair/${encodeURIComponent(clean)}`));
      if (!res.ok) {
        setPairValid(false);
        setPairStatus('INVALID / EXPIRED');
        setPairMessage('Pairing code is invalid or expired. Regenerate on laptop.');
        return false;
      }
      const data = await res.json();
      const ok = Boolean(data.valid);
      setPairValid(ok);
      setPairStatus(ok ? 'PAIRED' : 'INVALID');
      setPairMessage(ok ? `Paired with session ${clean}` : 'Invalid pairing code.');
      return ok;
    } catch (err) {
      setPairValid(false);
      setPairStatus('NETWORK ERROR');
      setPairMessage(`Unable to reach laptop backend: ${err.message}`);
      return false;
    }
  };

  useEffect(() => {
    if (initialCode) {
      verifyCode(initialCode);
    }
  }, [initialCode]);

  const startCamera = async (mode = facingMode) => {
    setErrorMsg('');
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setCameraState('CAMERA ERROR');
      setErrorMsg(
        'Camera API requires HTTPS. Open https://<laptop-ip>:5173/mobile-camera in Chrome.'
      );
      return false;
    }

    const token = ++opTokenRef.current;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraState('REQUESTING PERMISSION');

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      if (token !== opTokenRef.current) {
        mediaStream.getTracks().forEach((t) => t.stop());
        return false;
      }

      streamRef.current = mediaStream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = mediaStream;
        await new Promise((resolve) => {
          if (video.readyState >= 1) return resolve();
          video.onloadedmetadata = () => resolve();
        });
        if (token !== opTokenRef.current) return false;
        try {
          await video.play();
        } catch (playErr) {
          if (playErr?.name !== 'AbortError') throw playErr;
        }
      }
      setCameraState('CAMERA READY');
      return true;
    } catch (err) {
      if (token !== opTokenRef.current) return false;
      setCameraState('CAMERA ERROR');
      const msg =
        err?.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow camera access in Chrome site settings.'
          : err?.name === 'NotFoundError'
            ? 'No camera found on this device.'
            : err?.message || 'Camera permission denied or unavailable.';
      setErrorMsg(msg);
      return false;
    }
  };

  const toggleFacing = async () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (streamRef.current) {
      await startCamera(next);
    }
  };

  const startStreaming = async () => {
    setErrorMsg('');
    const ok = await verifyCode(code);
    if (!ok) return;

    if (!streamRef.current) {
      const camOk = await startCamera(facingMode);
      if (!camOk || !streamRef.current) return;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    const clean = code.toUpperCase().trim();
    const socketUrl = wsUrl(`/ws/mobile/${encodeURIComponent(clean)}`);

    setWsState('CONNECTING');
    const ws = new WebSocket(socketUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsState('CONNECTED');
      setPairStatus('CONNECTED');
      setStreaming(true);

      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = setInterval(() => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || ws.readyState !== WebSocket.OPEN || video.readyState < 2) {
          return;
        }
        canvas.width = 480;
        canvas.height = 360;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, 480, 360);
        const image_b64 = canvas.toDataURL('image/jpeg', 0.65);
        ws.send(
          JSON.stringify({
            type: 'frame',
            image_b64,
            camera_id: `PHONE-${clean}`,
            conf_threshold: 0.25,
          })
        );
        setFramesSent((n) => n + 1);
      }, 660); // ~1.5 FPS
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'frame_ack') {
          setLastAck(msg);
        }
      } catch {
        // ignore
      }
    };

    ws.onerror = () => {
      setWsState('NETWORK ERROR');
      setErrorMsg('WebSocket connection failed. Verify laptop backend & Wi-Fi.');
    };

    ws.onclose = (ev) => {
      setStreaming(false);
      setWsState(ev?.code === 4004 ? 'PAIR EXPIRED' : 'DISCONNECTED');
      if (ev?.code === 4004) {
        setPairValid(false);
        setPairStatus('EXPIRED');
        setErrorMsg('Pairing code expired or invalid.');
      }
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  };

  const stopStreaming = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setStreaming(false);
    setWsState('DISCONNECTED');
    if (pairValid) setPairStatus('PAIRED');
  };

  return (
    <div className="gpi-mobile-cam-page">
      <div className="gpi-mobile-cam-card">
        <div className="gpi-mobile-header">
          <span className="eyebrow">GHOST POPULATION INTELLIGENCE</span>
          <h1>MOBILE WILDLIFE CAMERA</h1>
          <p className="sub">Stream live camera frames to your laptop AI workstation.</p>
        </div>

        <div className="gpi-mobile-pair-row">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="6-CHAR CODE"
            maxLength={8}
            className="gpi-code-input"
            aria-label="Pairing code"
          />
          <button type="button" className="gpi-btn gpi-btn-secondary" onClick={() => verifyCode(code)}>
            Verify
          </button>
        </div>

        <div className="gpi-mobile-status-row">
          <span className={`badge ${pairValid ? 'badge-emerald' : 'badge-amber'}`}>
            Pairing: {pairStatus}
          </span>
          <span className={`badge ${wsState === 'CONNECTED' ? 'badge-emerald' : wsState.includes('ERROR') ? 'badge-rose' : 'badge-cyan'}`}>
            Network: {wsState}
          </span>
          <span className={`badge ${cameraState === 'CAMERA READY' ? 'badge-emerald' : cameraState === 'CAMERA ERROR' ? 'badge-rose' : 'badge-cyan'}`}>
            {cameraState}
          </span>
        </div>

        {pairMessage && (
          <div className={`gpi-status-banner ${pairValid ? 'is-ok' : 'is-warn'}`}>
            {pairMessage}
          </div>
        )}

        {errorMsg && <div className="gpi-status-banner is-error">{errorMsg}</div>}

        <div className="gpi-mobile-video-wrap">
          <video ref={videoRef} playsInline muted className="gpi-mobile-video" />
          <canvas ref={canvasRef} style={{ display: 'none' }} />
          {cameraState !== 'CAMERA READY' && (
            <div className="gpi-mobile-video-empty">
              Tap <strong>Start Camera</strong> to request rear camera permission.
            </div>
          )}
          <div className="gpi-mobile-badges">
            <span className="badge badge-cyan">{facingMode === 'environment' ? 'REAR CAM' : 'FRONT CAM'}</span>
            {streaming && <span className="badge badge-emerald">LIVE 1.5 FPS</span>}
          </div>
        </div>

        <div className="gpi-mobile-controls">
          {cameraState !== 'CAMERA READY' ? (
            <button type="button" className="gpi-btn gpi-btn-secondary" onClick={() => startCamera(facingMode)}>
              Start Camera
            </button>
          ) : (
            <button type="button" className="gpi-btn gpi-btn-secondary" onClick={stopCameraTracks}>
              Stop Camera
            </button>
          )}

          <button type="button" className="gpi-btn gpi-btn-secondary" onClick={toggleFacing}>
            Switch Camera ({facingMode === 'environment' ? 'Rear' : 'Front'})
          </button>

          {!streaming ? (
            <button type="button" className="gpi-btn gpi-btn-primary" onClick={startStreaming}>
              Start Streaming
            </button>
          ) : (
            <button type="button" className="gpi-btn gpi-btn-rose" onClick={stopStreaming}>
              Stop Streaming
            </button>
          )}
        </div>

        <div className="gpi-mobile-telemetry">
          <div>
            <span>Frames Sent</span>
            <strong>{framesSent}</strong>
          </div>
          <div>
            <span>AI Status</span>
            <strong>{lastAck?.ai_status || 'IDLE'}</strong>
          </div>
          <div>
            <span>Detections</span>
            <strong>{lastAck?.detections?.length ?? 0}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function MobileCameraPage() {
  return (
    <MobileErrorBoundary>
      <MobileCameraInner />
    </MobileErrorBoundary>
  );
}
