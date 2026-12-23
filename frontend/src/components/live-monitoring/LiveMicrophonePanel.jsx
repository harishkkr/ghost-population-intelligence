import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Circle,
  Square,
  AlertTriangle,
  Cpu,
  Download,
} from 'lucide-react';
import Card from '../ui/Card';
import { apiUrl } from '../../api/client';

export default function LiveMicrophonePanel({
  audioStatus,
  onAudioResult,
  onMicStateChange,
}) {
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceRef = useRef(null);
  const rafRef = useRef(null);
  const waveCanvasRef = useRef(null);
  const specCanvasRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const recTimerRef = useRef(null);
  const opTokenRef = useRef(0);

  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [micState, setMicState] = useState('MIC OFF'); // MIC OFF | REQUESTING PERMISSION | LISTENING | MICROPHONE ERROR
  const [inputLevelPct, setInputLevelPct] = useState(0);
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [savedClips, setSavedClips] = useState([]);
  const [permissionError, setPermissionError] = useState('');
  const [aiMessage, setAiMessage] = useState('');

  const listening = micState === 'LISTENING';

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const mics = all.filter((d) => d.kind === 'audioinput');
      setDevices(mics);
      setSelectedDeviceId((prev) => (prev || (mics[0]?.deviceId ?? '')));
    } catch {
      // Ignore pre-permission errors
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  }, []);

  const releaseAudio = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (sourceRef.current) {
      try {
        sourceRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setInputLevelPct(0);
  }, []);

  const stopListening = useCallback(() => {
    opTokenRef.current += 1;
    stopRecording();
    releaseAudio();
    setMicState('MIC OFF');
    if (onMicStateChange) onMicStateChange('MIC OFF');
  }, [onMicStateChange, releaseAudio, stopRecording]);

  useEffect(() => {
    return () => {
      opTokenRef.current += 1;
      stopRecording();
      releaseAudio();
    };
  }, [releaseAudio, stopRecording]);

  const startVisualizerLoop = useCallback((analyser) => {
    const timeData = new Uint8Array(analyser.fftSize);
    const freqData = new Uint8Array(analyser.frequencyBinCount);
    let frameTick = 0;

    const renderLoop = () => {
      if (!analyserRef.current) return;
      analyserRef.current.getByteTimeDomainData(timeData);
      analyserRef.current.getByteFrequencyData(freqData);

      // Compute real RMS input level from actual microphone samples
      let sumSq = 0;
      for (let i = 0; i < timeData.length; i++) {
        const norm = (timeData[i] - 128) / 128;
        sumSq += norm * norm;
      }
      const rms = Math.sqrt(sumSq / timeData.length);
      const level = Math.min(100, Math.round(rms * 260));
      if (frameTick++ % 4 === 0) {
        setInputLevelPct(level);
      }

      // 1. Real-time Waveform Canvas
      const wc = waveCanvasRef.current;
      if (wc) {
        const wctx = wc.getContext('2d');
        wctx.fillStyle = '#03080d';
        wctx.fillRect(0, 0, wc.width, wc.height);
        wctx.lineWidth = 2;
        wctx.strokeStyle = '#4ef2b2';
        wctx.beginPath();
        const sliceW = wc.width / timeData.length;
        let x = 0;
        for (let i = 0; i < timeData.length; i++) {
          const v = timeData[i] / 128.0;
          const y = (v * wc.height) / 2;
          if (i === 0) wctx.moveTo(x, y);
          else wctx.lineTo(x, y);
          x += sliceW;
        }
        wctx.lineTo(wc.width, wc.height / 2);
        wctx.stroke();
      }

      // 2. Real-time Frequency Spectrum Canvas
      const sc = specCanvasRef.current;
      if (sc) {
        const sctx = sc.getContext('2d');
        sctx.fillStyle = '#03080d';
        sctx.fillRect(0, 0, sc.width, sc.height);
        const barCount = 48;
        const step = Math.max(1, Math.floor(freqData.length / barCount));
        const barW = sc.width / barCount;
        for (let i = 0; i < barCount; i++) {
          const val = freqData[i * step] / 255;
          const barH = val * sc.height;
          sctx.fillStyle = val > 0.72 ? '#f5a623' : '#67d4ff';
          sctx.fillRect(i * barW + 1, sc.height - barH, Math.max(2, barW - 2), barH);
        }
      }

      rafRef.current = requestAnimationFrame(renderLoop);
    };

    rafRef.current = requestAnimationFrame(renderLoop);
  }, []);

  const startListening = async (overrideDeviceId) => {
    setPermissionError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicState('MICROPHONE ERROR');
      setPermissionError('Microphone API requires HTTPS or localhost.');
      return;
    }

    const token = ++opTokenRef.current;
    setMicState('REQUESTING PERMISSION');
    if (onMicStateChange) onMicStateChange('REQUESTING PERMISSION');
    stopRecording();
    releaseAudio();

    const devId = overrideDeviceId !== undefined ? overrideDeviceId : selectedDeviceId;
    const constraints = {
      audio: devId
        ? { deviceId: { exact: devId }, echoCancellation: false, noiseSuppression: false }
        : { echoCancellation: false, noiseSuppression: false },
      video: false,
    };

    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (token !== opTokenRef.current) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      streamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (token !== opTokenRef.current) {
        ctx.close().catch(() => {});
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }

      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      sourceRef.current = source;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      analyserRef.current = analyser;

      setMicState('LISTENING');
      if (onMicStateChange) onMicStateChange('LISTENING');
      await refreshDevices();
      startVisualizerLoop(analyser);

      fetch(apiUrl('/monitoring/status'))
        .then((r) => (r.ok ? r.json() : null))
        .then((st) => {
          if (st?.audio && onAudioResult) {
            setAiMessage(
              st.audio.available
                ? 'YAMNet audio classifier ready.'
                : 'AI AUDIO ENGINE UNAVAILABLE (YAMNet/BirdNET not installed). Live waveform & spectrum active locally.'
            );
          }
        })
        .catch(() => {});
    } catch (err) {
      if (token !== opTokenRef.current) return;
      const msg =
        err?.name === 'NotAllowedError'
          ? 'Microphone permission denied. Allow microphone access in browser settings.'
          : err?.name === 'NotFoundError'
            ? 'No microphone device found.'
            : `Unable to start microphone: ${err?.message || err}`;
      setPermissionError(msg);
      setMicState('MICROPHONE ERROR');
      if (onMicStateChange) onMicStateChange('MICROPHONE ERROR');
      releaseAudio();
    }
  };

  const toggleRecording = () => {
    if (!listening || !streamRef.current) return;
    if (recording) {
      stopRecording();
      return;
    }

    try {
      chunksRef.current = [];
      const mr = new MediaRecorder(streamRef.current);
      recorderRef.current = mr;

      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setSavedClips((prev) => [
          {
            id: `CLIP-${Date.now()}`,
            url,
            timestamp: new Date().toISOString().slice(11, 19),
            durationSec: recSeconds,
          },
          ...prev,
        ]);
        setRecSeconds(0);
      };

      mr.start();
      setRecording(true);
      setRecSeconds(0);
      recTimerRef.current = setInterval(() => {
        setRecSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      setPermissionError(`Recording unavailable: ${err.message}`);
    }
  };

  const aiReady = Boolean(audioStatus?.available);
  const micBadgeClass =
    micState === 'LISTENING'
      ? 'badge-emerald'
      : micState === 'MICROPHONE ERROR'
        ? 'badge-rose'
        : micState === 'REQUESTING PERMISSION'
          ? 'badge-amber'
          : 'badge-cyan';

  return (
    <Card
      eyebrow="REAL MICROPHONE STREAM · Web Audio API"
      title="Live Bioacoustic Monitoring"
      className="gpi-cmd-panel"
    >
      <div className="gpi-live-controls">
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`gpi-btn ${listening ? 'gpi-btn-rose' : 'gpi-btn-primary'}`}
            onClick={() => (listening ? stopListening() : startListening())}
          >
            {listening ? <MicOff size={15} /> : <Mic size={15} />}
            <span>{listening ? 'Stop Listening' : 'Start Listening'}</span>
          </button>

          <button
            type="button"
            className={`gpi-btn ${recording ? 'gpi-btn-amber' : 'gpi-btn-secondary'}`}
            onClick={toggleRecording}
            disabled={!listening}
            title="Only records when you explicitly click Record"
          >
            {recording ? <Square size={14} /> : <Circle size={14} style={{ color: 'var(--accent-rose)' }} />}
            <span>{recording ? `Stop Rec (${recSeconds}s)` : 'Record Clip'}</span>
          </button>
        </div>

        {devices.length > 0 && (
          <select
            value={selectedDeviceId}
            onChange={(e) => {
              setSelectedDeviceId(e.target.value);
              if (listening) startListening(e.target.value);
            }}
            className="gpi-select"
            aria-label="Select microphone device"
          >
            {devices.map((d, idx) => (
              <option key={d.deviceId || idx} value={d.deviceId}>
                {d.label || `Microphone ${idx + 1}`}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="gpi-live-meta-bar">
        <span className={`badge ${micBadgeClass}`}>{micState}</span>
        <span className="gpi-mono-chip">Input Level: {inputLevelPct}%</span>
        {recording && (
          <span className="badge badge-rose">RECORDING · {recSeconds}s</span>
        )}
        <span className={`badge ${aiReady ? 'badge-emerald' : 'badge-amber'}`}>
          <Cpu size={11} style={{ marginRight: '0.25rem', verticalAlign: '-1px' }} />
          {audioStatus?.status ?? 'CHECKING AI...'}
        </span>
      </div>

      {/* Real Microphone Input Level Meter */}
      <div className="bar-track" style={{ marginBottom: '0.85rem', height: '7px' }}>
        <div
          className="bar-fill"
          style={{
            width: `${inputLevelPct}%`,
            background: inputLevelPct > 75 ? '#f5a623' : '#4ef2b2',
            transition: 'width 0.08s linear',
          }}
        />
      </div>

      {permissionError && (
        <div className="gpi-cmd-notice" style={{ marginBottom: '0.85rem', borderColor: 'rgba(255,91,110,0.5)', background: 'rgba(255,91,110,0.1)', color: '#ffb4bd' }}>
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          <span>{permissionError}</span>
        </div>
      )}

      <div className="gpi-audio-canvases">
        <div>
          <div className="kpi-label" style={{ marginBottom: '0.35rem' }}>Real-Time Waveform</div>
          <canvas ref={waveCanvasRef} width={520} height={105} className="gpi-audio-canvas" />
        </div>
        <div>
          <div className="kpi-label" style={{ marginBottom: '0.35rem' }}>Frequency Spectrum</div>
          <canvas ref={specCanvasRef} width={520} height={105} className="gpi-audio-canvas" />
        </div>
      </div>

      {savedClips.length > 0 && (
        <div style={{ marginTop: '0.85rem' }}>
          <div className="kpi-label" style={{ marginBottom: '0.4rem' }}>
            Saved User Recordings ({savedClips.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '140px', overflowY: 'auto' }}>
            {savedClips.map((clip) => (
              <div key={clip.id} className="gpi-clip-row">
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>
                  {clip.timestamp} UTC ({clip.durationSec}s)
                </span>
                <audio controls src={clip.url} style={{ height: '28px', flex: 1 }} />
                <a href={clip.url} download={`${clip.id}.webm`} className="gpi-mini-btn">
                  <Download size={12} /> Save
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="gpi-ai-note">
        <strong>Bioacoustic AI Status:</strong>{' '}
        {aiMessage || (aiReady ? 'YAMNet ready.' : 'AI AUDIO ENGINE UNAVAILABLE — YAMNet / BirdNET packages are not installed. Live waveform & spectrum run locally.')}
        <br />
        <span style={{ color: 'var(--text-muted)' }}>
          {audioStatus?.limitations || 'Listening does not automatically record or save audio.'}
        </span>
      </div>
    </Card>
  );
}
