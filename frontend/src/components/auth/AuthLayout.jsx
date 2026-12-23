import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Image as ImageIcon,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Trees,
  Upload,
  X,
} from 'lucide-react';

const STORAGE_KEY = 'gpi_auth_bg_settings_v1';
const DEFAULT_BG_URL = '/assets/auth-forest-bg.jpg';

const DEFAULT_SETTINGS = {
  imageUrl: DEFAULT_BG_URL,
  position: 'center', // 'left' | 'center' | 'right'
  zoom: 1.0,
};

function loadSavedBg() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      imageUrl: parsed.imageUrl === null ? null : (parsed.imageUrl || DEFAULT_BG_URL),
      position: ['left', 'center', 'right'].includes(parsed.position) ? parsed.position : 'center',
      zoom: typeof parsed.zoom === 'number' ? Math.min(1.5, Math.max(1.0, parsed.zoom)) : 1.0,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function AuthLayout({ children }) {
  const [bgSettings, setBgSettings] = useState(loadSavedBg);
  const [panelOpen, setPanelOpen] = useState(false);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bgSettings));
    } catch {
      // Ignore storage quota exceeded on very large custom images
    }
  }, [bgSettings]);

  const handleFileChange = (e) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Image must be under 5 MB so it saves reliably.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const applyPendingImage = () => {
    if (!pendingPreviewUrl) return;
    setBgSettings((prev) => ({ ...prev, imageUrl: pendingPreviewUrl }));
    setPendingPreviewUrl(null);
    setUploadError('');
  };

  const removeBackground = () => {
    setPendingPreviewUrl(null);
    setBgSettings((prev) => ({ ...prev, imageUrl: null }));
  };

  const resetBackground = () => {
    setPendingPreviewUrl(null);
    setUploadError('');
    setBgSettings(DEFAULT_SETTINGS);
  };

  const activeImage = pendingPreviewUrl || bgSettings.imageUrl;
  const objectPosition =
    bgSettings.position === 'left'
      ? 'left center'
      : bgSettings.position === 'right'
        ? 'right center'
        : 'center center';

  return (
    <div className="gpi-auth-shell">
      {/* Static Full-Screen Forest Background + Readability Overlay */}
      {activeImage && (
        <div
          className="gpi-auth-bg-image"
          style={{
            backgroundImage: `url(${activeImage})`,
            backgroundPosition: objectPosition,
            transform: `scale(${bgSettings.zoom})`,
          }}
          aria-hidden="true"
        />
      )}
      <div className="gpi-auth-bg-overlay" aria-hidden="true" />

      {/* Top Bar: Back to Platform + Background Customizer Trigger */}
      <header className="gpi-auth-topbar">
        <Link to="/" className="gpi-auth-back-link">
          <ArrowLeft size={15} />
          <span>Back to Home</span>
        </Link>

        <button
          type="button"
          className="gpi-auth-bg-trigger"
          onClick={() => setPanelOpen((v) => !v)}
          aria-expanded={panelOpen}
        >
          <SlidersHorizontal size={14} />
          <span>Customize Background</span>
        </button>
      </header>

      {/* Background Customization Popover */}
      {panelOpen && (
        <div className="gpi-auth-bg-popover" role="region" aria-label="Background Image Settings">
          <div className="gpi-auth-bg-pop-head">
            <span>Background Image</span>
            <button
              type="button"
              className="gpi-icon-btn"
              onClick={() => setPanelOpen(false)}
              aria-label="Close background settings"
            >
              <X size={14} />
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />

          <div className="gpi-auth-bg-actions">
            <button
              type="button"
              className="gpi-btn gpi-btn-secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} />
              <span>{bgSettings.imageUrl ? 'Change Image' : 'Upload Background Image'}</span>
            </button>

            <button
              type="button"
              className="gpi-btn gpi-btn-secondary"
              onClick={removeBackground}
              disabled={!bgSettings.imageUrl && !pendingPreviewUrl}
            >
              <Trash2 size={14} />
              <span>Remove</span>
            </button>
          </div>

          {uploadError && (
            <div className="gpi-status-banner is-error" style={{ marginTop: '0.5rem' }}>
              {uploadError}
            </div>
          )}

          {pendingPreviewUrl && (
            <div className="gpi-auth-preview-box">
              <div className="gpi-auth-preview-label">
                <ImageIcon size={13} />
                <span>Preview before applying</span>
              </div>
              <img
                src={pendingPreviewUrl}
                alt="Selected background preview"
                className="gpi-auth-preview-thumb"
              />
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  className="gpi-btn gpi-btn-primary"
                  style={{ flex: 1 }}
                  onClick={applyPendingImage}
                >
                  <Check size={14} />
                  <span>Apply Background</span>
                </button>
                <button
                  type="button"
                  className="gpi-btn gpi-btn-secondary"
                  onClick={() => setPendingPreviewUrl(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="gpi-auth-bg-control">
            <span>Position</span>
            <div className="gpi-auth-pos-group">
              {['left', 'center', 'right'].map((pos) => (
                <button
                  key={pos}
                  type="button"
                  className={`region-btn ${bgSettings.position === pos ? 'active' : ''}`}
                  onClick={() => setBgSettings((prev) => ({ ...prev, position: pos }))}
                >
                  {pos.charAt(0).toUpperCase() + pos.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="gpi-auth-bg-control">
            <span>Zoom ({bgSettings.zoom.toFixed(2)}×)</span>
            <input
              type="range"
              min="1"
              max="1.5"
              step="0.05"
              value={bgSettings.zoom}
              onChange={(e) =>
                setBgSettings((prev) => ({ ...prev, zoom: Number(e.target.value) }))
              }
              style={{ width: '100%', accentColor: '#69D99A' }}
            />
          </div>

          <button
            type="button"
            className="gpi-btn gpi-btn-secondary"
            style={{ width: '100%', marginTop: '0.4rem' }}
            onClick={resetBackground}
          >
            <RotateCcw size={13} />
            <span>Reset to Default Background</span>
          </button>
        </div>
      )}

      {/* Main Split Grid: Left Branding + Right Glassmorphism Card */}
      <main className="gpi-auth-main">
        <motion.section
          className="gpi-auth-brand"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          <div className="gpi-auth-logo-row">
            <div className="gpi-auth-logo-mark">
              <Trees size={22} />
            </div>
            <span className="gpi-auth-sys-label">
              LIVE SURVEILLANCE SYSTEM · ACCESS PORTAL
            </span>
          </div>

          <h1 className="gpi-auth-title">GHOST POPULATION INTELLIGENCE</h1>
          <p className="gpi-auth-subtitle">
            Advanced Wildlife Surveillance &amp; Ecological Intelligence Platform
          </p>
          <p className="gpi-auth-copy">
            &ldquo;Monitoring biodiversity. Detecting ecological changes. Protecting wildlife
            through intelligent technology.&rdquo;
          </p>

          <div className="gpi-auth-meta-strip">
            <span>Occupancy (ψ) &amp; Detection (p)</span>
            <span>·</span>
            <span>Camera-Trap &amp; Bioacoustic AI</span>
            <span>·</span>
            <span>Field Audit Command</span>
          </div>
        </motion.section>

        <motion.section
          className="gpi-auth-card-wrap"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: 'easeOut' }}
        >
          <div className="gpi-auth-glass-card">{children}</div>
        </motion.section>
      </main>
    </div>
  );
}
