import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Trees } from 'lucide-react';

const DEFAULT_BG_URL = '/assets/auth-forest-bg.jpg';

export default function AuthLayout({ children }) {
  return (
    <div className="gpi-auth-shell">
      {/* Static Full-Screen Forest Background + Readability Overlay */}
      <div
        className="gpi-auth-bg-image"
        style={{
          backgroundImage: `url(${DEFAULT_BG_URL})`,
          backgroundPosition: 'center center',
        }}
        aria-hidden="true"
      />
      <div className="gpi-auth-bg-overlay" aria-hidden="true" />

      {/* Top Bar: Back to Home */}
      <header className="gpi-auth-topbar">
        <Link to="/" className="gpi-auth-back-link">
          <ArrowLeft size={15} />
          <span>Back to Home</span>
        </Link>
      </header>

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
