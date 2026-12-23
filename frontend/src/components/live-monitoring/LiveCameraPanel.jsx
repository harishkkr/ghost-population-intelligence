import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Maximize2,
  Minimize2,
  Play,
  Square,
  Download,
  AlertTriangle,
  Cpu,
} from 'lucide-react';
import Card from '../ui/Card';
import { apiUrl, getAuthHeaders } from '../../api/client';

export default function LiveCameraPanel({
  visionStatus,
  onDetectionResult,
  onCameraActiveChange,
  externalPhoneFrame,
  phoneStatus,
  onOpenPhonePair,
}) {
  const videoRef = useRef(null);
  const phoneImgRef = useRef(null);
  const stageRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const captureCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const monitorTimerRef = useRef(null);
  const fpsTimerRef = useRef(null);
  const opTokenRef = useRef(0);
  const lastProcTimeRef = useRef(0);

  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [cameraState, setCameraState] = useState('CAMERA OFF'); // CAMERA OFF | REQUESTING PERMISSION | CAMERA ACTIVE | CAMERA ERROR
  const [monitoringActive, setMonitoringActive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [permissionError, setPermissionError] = useState('');
  const [resolution, setResolution] = useState('—');
  const [fps, setFps] = useState(0);
  const [liveTime, setLiveTime] = useState(() => new Date().toISOString().slice(11, 19));
  const [boxes, setBoxes] = useState([]);
  const [confThreshold, setConfThreshold] = useState(0.25);
  const [lastAiMessage, setLastAiMessage] = useState('');
  const [processingFps, setProcessingFps] = useState(0);
  const [inferenceMs, setInferenceMs] = useState(null);
  const [viewSource, setViewSource] = useState('local'); // 'local' | 'phone'
  const [debugStats, setDebugStats] = useState({
    framesProcessed: 0,
    objectsDetected: 0,
    personDetections: 0,
    inferenceStatus: 'IDLE',
    loadedModel: null,
    modelClasses: [],
    recentLogs: [],
  });

  const cameraActive = cameraState === 'CAMERA ACTIVE';
  const phoneConnected =
    (phoneStatus === 'CONNECTED' || phoneStatus === 'STREAMING') &&
    Boolean(externalPhoneFrame?.image_b64);

  // Automatically switch preview to phone when phone starts streaming and local cam is off
  useEffect(() => {
    if (phoneConnected && !cameraActive) {
      setViewSource('phone');
    } else if (!phoneConnected && viewSource === 'phone') {
      setViewSource('local');
    }
  }, [phoneConnected, cameraActive, viewSource]);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const cams = all.filter((d) => d.kind === 'videoinput');
      setDevices(cams);
      setSelectedDeviceId((prev) => (prev || (cams[0]?.deviceId ?? '')));
    } catch {
      // Ignore enumerateDevices errors prior to permission
    }
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setLiveTime(new Date().toISOString().slice(11, 19));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const stopMonitoring = useCallback(() => {
    if (monitorTimerRef.current) {
      clearInterval(monitorTimerRef.current);
      monitorTimerRef.current = null;
    }
    setMonitoringActive(false);
    setBoxes([]);
  }, []);

  const releaseStream = useCallback(() => {
    if (fpsTimerRef.current) {
      clearInterval(fpsTimerRef.current);
      fpsTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.srcObject = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    opTokenRef.current += 1; // Cancel any in-flight startCamera promise
    stopMonitoring();
    releaseStream();
    setCameraState('CAMERA OFF');
    setResolution('—');
    setFps(0);
    if (onCameraActiveChange) onCameraActiveChange(false);
  }, [onCameraActiveChange, releaseStream, stopMonitoring]);

  useEffect(() => {
    return () => {
      opTokenRef.current += 1;
      stopMonitoring();
      releaseStream();
    };
  }, [releaseStream, stopMonitoring]);

  const startCamera = async (overrideDeviceId) => {
    setPermissionError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('CAMERA ERROR');
      setPermissionError('Camera API (navigator.mediaDevices.getUserMedia) requires HTTPS or localhost.');
      return;
    }

    const token = ++opTokenRef.current;
    setCameraState('REQUESTING PERMISSION');
    stopMonitoring();
    releaseStream();

    const devId = overrideDeviceId !== undefined ? overrideDeviceId : selectedDeviceId;
    const constraints = {
      video: devId
        ? { deviceId: { exact: devId }, width: { ideal: 640 }, height: { ideal: 480 } }
        : { width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    };

    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      // If user clicked Stop or switched camera while permission prompt was open, abort cleanly
      if (token !== opTokenRef.current) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return;

      // Assign srcObject once and wait for loadedmetadata before calling play()
      video.srcObject = stream;
      await new Promise((resolve) => {
        if (video.readyState >= 1) {
          resolve();
          return;
        }
        const onMeta = () => {
          video.removeEventListener('loadedmetadata', onMeta);
          resolve();
        };
        video.addEventListener('loadedmetadata', onMeta, { once: true });
      });

      if (token !== opTokenRef.current) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }

      try {
        await video.play();
      } catch (playErr) {
        if (playErr?.name !== 'AbortError') throw playErr;
      }

      if (token !== opTokenRef.current) return;

      setViewSource('local');
      setCameraState('CAMERA ACTIVE');
      if (onCameraActiveChange) onCameraActiveChange(true);
      await refreshDevices();

      const track = stream.getVideoTracks()[0];
      const settings = track?.getSettings?.() ?? {};
      if (settings.width && settings.height) {
        setResolution(`${settings.width}×${settings.height}`);
      }
      setFps(Math.round(settings.frameRate || 30));

      fpsTimerRef.current = setInterval(() => {
        if (videoRef.current?.videoWidth) {
          setResolution(`${videoRef.current.videoWidth}×${videoRef.current.videoHeight}`);
        }
      }, 1500);
    } catch (err) {
      if (token !== opTokenRef.current) return;
      const msg =
        err?.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow webcam access in your browser site settings.'
          : err?.name === 'NotFoundError'
            ? 'No camera device found on this system.'
            : `Unable to start camera: ${err?.message || err}`;
      setPermissionError(msg);
      setCameraState('CAMERA ERROR');
      releaseStream();
    }
  };

  const sendSampledFrame = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !video.videoWidth) return;

    const canvas = captureCanvasRef.current || document.createElement('canvas');
    captureCanvasRef.current = canvas;
    canvas.width = 480;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageB64 = canvas.toDataURL('image/jpeg', 0.72);

    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(apiUrl('/monitoring/camera/frame'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          image_b64: imageB64,
          camera_id: 'LOCAL-WEBCAM-01',
          conf_threshold: confThreshold,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const nowMs = performance.now();
      if (lastProcTimeRef.current > 0) {
        const dt = (nowMs - lastProcTimeRef.current) / 1000;
        if (dt > 0.05) setProcessingFps(Number((1 / dt).toFixed(1)));
      }
      lastProcTimeRef.current = nowMs;
      if (typeof data.inference_ms === 'number') setInferenceMs(data.inference_ms);
      setBoxes(data.detections ?? []);
      const infStatus = data.inference_status || data.reason || (data.model_available ? 'FRAME PROCESSED' : 'AI ENGINE OFFLINE');
      setLastAiMessage(infStatus);
      setDebugStats((prev) => ({
        framesProcessed: prev.framesProcessed + 1,
        objectsDetected: prev.objectsDetected + (data.detected_count ?? data.detections?.length ?? 0),
        personDetections: prev.personDetections + (data.person_count ?? 0),
        inferenceStatus: infStatus,
        loadedModel: data.model || prev.loadedModel,
        modelClasses: data.model_classes?.length ? data.model_classes : prev.modelClasses,
        recentLogs:
          data.detections?.length > 0
            ? [
                ...data.detections.map((d) => ({
                  id: `${data.timestamp}-${d.class_id}-${Math.random().toString(16).slice(2, 6)}`,
                  classId: d.class_id,
                  species: d.species,
                  confidence: d.confidence,
                  bbox: d.bbox_xyxy || d.bbox_norm,
                  timestamp: data.timestamp?.slice(11, 19) || '',
                })),
                ...prev.recentLogs,
              ].slice(0, 8)
            : prev.recentLogs,
      }));
      if (onDetectionResult) onDetectionResult(data);
    } catch (err) {
      setLastAiMessage(`AI INFERENCE ERROR (${err.message})`);
      setDebugStats((prev) => ({ ...prev, inferenceStatus: 'AI INFERENCE ERROR' }));
      setBoxes([]);
    }
  }, [confThreshold, onDetectionResult]);

  const toggleMonitoring = () => {
    if (!cameraActive) return;
    if (monitoringActive) {
      stopMonitoring();
      return;
    }
    setMonitoringActive(true);
    sendSampledFrame();
    monitorTimerRef.current = setInterval(sendSampledFrame, 750);
  };

  const captureSnapshot = () => {
    if (viewSource === 'phone' && externalPhoneFrame?.image_b64) {
      const a = document.createElement('a');
      a.href = externalPhoneFrame.image_b64;
      a.download = `gpi-phone-snapshot-${Date.now()}.jpg`;
      a.click();
      return;
    }
    const video = videoRef.current;
    if (!video || !cameraActive || !video.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = video.videoWidth;
    c.height = video.videoHeight;
    c.getContext('2d').drawImage(video, 0, 0);
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `gpi-snapshot-${Date.now()}.png`;
    a.click();
  };

  const toggleFullscreen = async () => {
    if (!stageRef.current) return;
    if (!document.fullscreenElement) {
      await stageRef.current.requestFullscreen?.();
    } else {
      await document.exitFullscreen?.();
    }
  };

  const aiReady = Boolean(visionStatus?.available);
  const activeBoxes = viewSource === 'phone' ? (externalPhoneFrame?.detections ?? []) : boxes;
  const activeInferenceMs =
    viewSource === 'phone' ? (externalPhoneFrame?.inference_ms ?? null) : inferenceMs;

  // Track phone stream processing FPS & debug stats when phone frames arrive
  useEffect(() => {
    if (viewSource !== 'phone' || !externalPhoneFrame?.timestamp) return;
    const nowMs = performance.now();
    if (lastProcTimeRef.current > 0) {
      const dt = (nowMs - lastProcTimeRef.current) / 1000;
      if (dt > 0.05 && dt < 10) setProcessingFps(Number((1 / dt).toFixed(1)));
    }
    lastProcTimeRef.current = nowMs;

    const infStatus = externalPhoneFrame.inference_status || externalPhoneFrame.reason || 'FRAME PROCESSED';
    setDebugStats((prev) => ({
      framesProcessed: prev.framesProcessed + 1,
      objectsDetected: prev.objectsDetected + (externalPhoneFrame.detected_count ?? externalPhoneFrame.detections?.length ?? 0),
      personDetections: prev.personDetections + (externalPhoneFrame.person_count ?? 0),
      inferenceStatus: infStatus,
      loadedModel: externalPhoneFrame.model || prev.loadedModel,
      modelClasses: externalPhoneFrame.model_classes?.length ? externalPhoneFrame.model_classes : prev.modelClasses,
      recentLogs:
        externalPhoneFrame.detections?.length > 0
          ? [
              ...externalPhoneFrame.detections.map((d) => ({
                id: `${externalPhoneFrame.timestamp}-${d.class_id}-${Math.random().toString(16).slice(2, 6)}`,
                classId: d.class_id,
                species: d.species,
                confidence: d.confidence,
                bbox: d.bbox_xyxy || d.bbox_norm,
                timestamp: externalPhoneFrame.timestamp?.slice(11, 19) || '',
              })),
              ...prev.recentLogs,
            ].slice(0, 8)
          : prev.recentLogs,
    }));
  }, [viewSource, externalPhoneFrame?.timestamp]);

  // Draw pixel-aligned YOLO bounding boxes on HTML Canvas overlay
  useEffect(() => {
    const drawOverlay = () => {
      const canvas = overlayCanvasRef.current;
      const stage = stageRef.current;
      if (!canvas || !stage) return;

      const stageW = stage.clientWidth;
      const stageH = stage.clientHeight;
      if (!stageW || !stageH) return;

      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(stageW * dpr) || canvas.height !== Math.round(stageH * dpr)) {
        canvas.width = Math.round(stageW * dpr);
        canvas.height = Math.round(stageH * dpr);
      }

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, stageW, stageH);

      const isPhone = viewSource === 'phone' && phoneConnected;
      const isLocal = viewSource === 'local' && cameraActive;
      if ((!isPhone && !isLocal) || activeBoxes.length === 0) return;

      // Determine source media element & intrinsic dimensions
      const mediaEl = isPhone ? phoneImgRef.current : videoRef.current;
      const srcW = isPhone
        ? (externalPhoneFrame?.frame_size?.[0] || mediaEl?.naturalWidth || 480)
        : (mediaEl?.videoWidth || 640);
      const srcH = isPhone
        ? (externalPhoneFrame?.frame_size?.[1] || mediaEl?.naturalHeight || 360)
        : (mediaEl?.videoHeight || 480);

      // Compute rendered object-fit: contain rectangle inside stage
      const rect = mediaEl?.getBoundingClientRect?.();
      const stageRect = stage.getBoundingClientRect();
      const boxW = rect?.width || stageW;
      const boxH = rect?.height || stageH;
      const offsetLeft = rect ? rect.left - stageRect.left : 0;
      const offsetTop = rect ? rect.top - stageRect.top : 0;

      const scale = Math.min(boxW / Math.max(srcW, 1), boxH / Math.max(srcH, 1));
      const drawW = srcW * scale;
      const drawH = srcH * scale;
      const drawX = offsetLeft + (boxW - drawW) / 2;
      const drawY = offsetTop + (boxH - drawH) / 2;

      const CLASS_COLORS = {
        person: '#22c55e',
        tiger: '#ff6b35',
        leopard: '#f59e0b',
        elephant: '#38bdf8',
        bear: '#a855f7',
        deer: '#34d399',
        bird: '#22d3ee',
        cat: '#fb7185',
        dog: '#4ade80',
        horse: '#facc15',
        cow: '#fb923c',
        sheep: '#e879f9',
        zebra: '#60a5fa',
        giraffe: '#fde047',
      };

      const getColor = (species) => {
        const key = String(species || '').toLowerCase();
        if (CLASS_COLORS[key]) return CLASS_COLORS[key];
        let hash = 0;
        for (let i = 0; i < key.length; i += 1) {
          hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
        }
        const hue = hash % 360;
        return `hsl(${hue}, 85%, 60%)`;
      };

      activeBoxes.forEach((b) => {
        const [nx, ny, nw, nh] = b.bbox_norm || [0, 0, 0, 0];
        const x = drawX + nx * drawW;
        const y = drawY + ny * drawH;
        const w = nw * drawW;
        const h = nh * drawH;
        const color = getColor(b.species);

        // Subtle translucent fill
        ctx.fillStyle = `${color}22`;
        ctx.fillRect(x, y, w, h);

        // Main bounding box
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);

        // Label pill (e.g. PERSON 95.4% #1)
        const idTag = b.track_id !== null && b.track_id !== undefined ? ` #${b.track_id}` : '';
        const label = `${String(b.species || 'unknown').toUpperCase()} ${(b.confidence * 100).toFixed(1)}%${idTag}`;
        ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
        const textW = ctx.measureText(label).width;
        const pillW = textW + 12;
        const pillH = 20;
        const pillY = y >= pillH + 2 ? y - pillH : y + 2;

        ctx.fillStyle = 'rgba(6, 11, 20, 0.88)';
        ctx.fillRect(x, pillY, pillW, pillH);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.strokeRect(x, pillY, pillW, pillH);

        ctx.fillStyle = color;
        ctx.fillText(label, x + 6, pillY + 14);
      });
    };

    drawOverlay();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(drawOverlay) : null;
    if (ro && stageRef.current) ro.observe(stageRef.current);
    return () => ro?.disconnect();
  }, [activeBoxes, viewSource, phoneConnected, cameraActive, externalPhoneFrame?.frame_size]);

  return (
    <Card
      eyebrow={viewSource === 'phone' ? 'ANDROID PHONE STREAM · WEBSOCKET' : 'LOCAL WEBCAM FEED · getUserMedia()'}
      title="Live Wildlife Camera Feed"
      className="gpi-cmd-panel"
    >
      <div className="gpi-live-controls">
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`gpi-btn ${cameraActive ? 'gpi-btn-rose' : 'gpi-btn-primary'}`}
            onClick={() => (cameraActive ? stopCamera() : startCamera())}
          >
            {cameraActive ? <CameraOff size={15} /> : <Camera size={15} />}
            <span>{cameraActive ? 'Stop Camera' : 'Start Camera'}</span>
          </button>

          <button
            type="button"
            className={`gpi-btn ${monitoringActive ? 'gpi-btn-amber' : 'gpi-btn-secondary'}`}
            onClick={toggleMonitoring}
            disabled={!cameraActive || viewSource === 'phone'}
          >
            {monitoringActive ? <Square size={14} /> : <Play size={14} />}
            <span>{monitoringActive ? 'Stop AI Scan' : 'Start AI Scan (1.5 FPS)'}</span>
          </button>

          {onOpenPhonePair && (
            <button type="button" className="gpi-btn gpi-btn-secondary" onClick={onOpenPhonePair}>
              Connect Phone Camera
            </button>
          )}

          <button
            type="button"
            className="gpi-btn gpi-btn-secondary"
            onClick={captureSnapshot}
            disabled={!cameraActive && !phoneConnected}
          >
            <Download size={14} /> Snapshot
          </button>
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {phoneConnected && cameraActive && (
            <div style={{ display: 'flex', gap: '0.3rem' }}>
              <button
                type="button"
                className={`region-btn ${viewSource === 'phone' ? 'active' : ''}`}
                onClick={() => setViewSource('phone')}
              >
                Phone
              </button>
              <button
                type="button"
                className={`region-btn ${viewSource === 'local' ? 'active' : ''}`}
                onClick={() => setViewSource('local')}
              >
                Laptop
              </button>
            </div>
          )}

          {devices.length > 0 && (
            <select
              value={selectedDeviceId}
              onChange={(e) => {
                setSelectedDeviceId(e.target.value);
                if (cameraActive) startCamera(e.target.value);
              }}
              className="gpi-select"
              aria-label="Select camera device"
            >
              {devices.map((d, idx) => (
                <option key={d.deviceId || idx} value={d.deviceId}>
                  {d.label || `Camera ${idx + 1}`}
                </option>
              ))}
            </select>
          )}

          <select
            value={confThreshold}
            onChange={(e) => setConfThreshold(Number(e.target.value))}
            className="gpi-select"
            aria-label="YOLO confidence threshold"
            title="YOLO confidence threshold"
          >
            <option value={0.15}>Conf ≥ 0.15</option>
            <option value={0.25}>Conf ≥ 0.25</option>
            <option value={0.35}>Conf ≥ 0.35</option>
            <option value={0.5}>Conf ≥ 0.50</option>
            <option value={0.65}>Conf ≥ 0.65</option>
          </select>

          <button
            type="button"
            className="gpi-icon-btn"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen camera preview"
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      <div className="gpi-live-meta-bar">
        <span className={`badge ${cameraActive ? 'badge-emerald' : cameraState === 'CAMERA ERROR' ? 'badge-rose' : 'badge-cyan'}`}>
          {cameraState}
        </span>
        <span className={`badge ${phoneConnected ? 'badge-emerald' : 'badge-cyan'}`}>
          PHONE: {phoneStatus || 'NOT PAIRED'}
        </span>
        <span className={`badge ${aiReady ? 'badge-emerald' : 'badge-amber'}`}>
          <Cpu size={11} style={{ marginRight: '0.25rem', verticalAlign: '-1px' }} />
          {visionStatus?.status ?? 'CHECKING AI...'}
        </span>
        <span className="gpi-mono-chip">UTC: {liveTime}</span>
        <span className="gpi-mono-chip">
          Res: {viewSource === 'phone' ? (externalPhoneFrame?.frame_size?.join('×') || '480×360') : resolution}
        </span>
        <span className="gpi-mono-chip">
          AI FPS: {processingFps || (viewSource === 'phone' ? '1-2' : fps)}
        </span>
        {activeInferenceMs !== null && (
          <span className="gpi-mono-chip">Latency: {activeInferenceMs} ms</span>
        )}
      </div>

      {permissionError && (
        <div className="gpi-cmd-notice" style={{ marginBottom: '0.85rem', borderColor: 'rgba(255,91,110,0.5)', background: 'rgba(255,91,110,0.1)', color: '#ffb4bd' }}>
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          <span>{permissionError}</span>
        </div>
      )}

      <div ref={stageRef} className="gpi-video-stage">
        <video
          ref={videoRef}
          muted
          playsInline
          className="gpi-video-el"
          style={{ display: viewSource === 'local' && cameraActive ? 'block' : 'none' }}
        />

        {viewSource === 'phone' && phoneConnected && (
          <img
            ref={phoneImgRef}
            src={externalPhoneFrame.image_b64}
            alt="Paired Android phone camera stream"
            className="gpi-video-el"
          />
        )}

        {!(viewSource === 'local' && cameraActive) && !(viewSource === 'phone' && phoneConnected) && (
          <div className="gpi-video-placeholder">
            <Camera size={34} style={{ color: 'var(--accent-cyan)', opacity: 0.6 }} />
            <p>
              Click <strong>Start Camera</strong> for laptop webcam or <strong>Connect Phone Camera</strong> to stream from Android.
            </p>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              No prerecorded or fake video is used.
            </span>
          </div>
        )}

        <canvas ref={overlayCanvasRef} className="gpi-bbox-overlay" />
      </div>

      <div className="gpi-ai-note">
        <strong>AI Detection Status:</strong>{' '}
        {viewSource === 'phone'
          ? (externalPhoneFrame?.inference_status || externalPhoneFrame?.reason || (aiReady ? 'YOLO active on phone stream' : 'AI ENGINE OFFLINE — phone camera preview active without YOLO.'))
          : (lastAiMessage || (aiReady ? `Model ${visionStatus?.model} ready on ${visionStatus?.device}.` : 'AI ENGINE OFFLINE — local webcam works without YOLO.'))}
        <br />
        <span style={{ color: 'var(--text-muted)' }}>
          {visionStatus?.limitations || 'Standard YOLO COCO weights cover person (class 0) and 10 general animal classes.'}
        </span>
      </div>

      {/* Detection Debug Panel */}
      <div className="gpi-ai-note" style={{ marginTop: '0.6rem', borderColor: 'rgba(56, 189, 248, 0.28)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.4rem' }}>
          <strong>Detection Debug Panel</strong>
          <span className={`badge ${debugStats.inferenceStatus === 'PERSON DETECTED' ? 'badge-emerald' : debugStats.inferenceStatus === 'AI INFERENCE ERROR' ? 'badge-rose' : 'badge-cyan'}`}>
            {debugStats.inferenceStatus}
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.35rem 0.75rem', fontFamily: 'var(--font-mono)', fontSize: '0.73rem' }}>
          <div>Loaded model: <strong>{debugStats.loadedModel || visionStatus?.model || '—'}</strong></div>
          <div>Confidence threshold: <strong>{confThreshold.toFixed(2)}</strong></div>
          <div>Frames processed: <strong>{debugStats.framesProcessed}</strong></div>
          <div>Objects detected: <strong>{debugStats.objectsDetected}</strong></div>
          <div>Person detections: <strong>{debugStats.personDetections}</strong></div>
          <div>
            Model classes ({(debugStats.modelClasses.length ? debugStats.modelClasses : (visionStatus?.model_classes || [])).length}):{' '}
            <span style={{ color: 'var(--text-muted)' }}>
              {(debugStats.modelClasses.length ? debugStats.modelClasses : (visionStatus?.model_classes || [])).slice(0, 8).join(', ')}
              {(debugStats.modelClasses.length ? debugStats.modelClasses : (visionStatus?.model_classes || [])).length > 8 ? '…' : ''}
            </span>
          </div>
        </div>
        {debugStats.recentLogs.length > 0 && (
          <div style={{ marginTop: '0.5rem', fontFamily: 'var(--font-mono)', fontSize: '0.71rem', color: 'var(--text-muted)' }}>
            <strong style={{ color: 'var(--text-primary)' }}>Recent real detections:</strong>
            {debugStats.recentLogs.slice(0, 4).map((l) => (
              <div key={l.id}>
                [{l.timestamp} UTC] cls={l.classId} ({l.species}) conf={(l.confidence * 100).toFixed(1)}% bbox=[{l.bbox?.join(', ')}]
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
