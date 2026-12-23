import React from 'react';
import { Link } from 'react-router-dom';

export default function GlobalFooter() {
  return (
    <footer className="gpi-footer ui-interactive">
      <div className="gpi-footer-inner">
        <div className="gpi-footer-brand">
          <div className="brand-mark" style={{ marginBottom: '0.65rem' }}>
            <span className="brand-dot" />
            <span>Ghost Population Intelligence</span>
          </div>
          <p className="gpi-footer-note">
            Scientifically calibrated biodiversity intelligence separating ecological occupancy (ψ)
            from imperfect detection probability (p). Observed non-detections never imply confirmed
            extinction.
          </p>
        </div>

        <div className="gpi-footer-cols">
          <div>
            <div className="kpi-label">Intelligence</div>
            <ul className="gpi-footer-list">
              <li><Link to="/observatory">3D Observatory</Link></li>
              <li><Link to="/live-monitoring">Live Monitoring</Link></li>
              <li><Link to="/command-center">Command Center</Link></li>
              <li><Link to="/bias-engine">Bias Engine</Link></li>
              <li><Link to="/psi-vs-p">ψ vs p Analysis</Link></li>
              <li><Link to="/field-audit">Field Audit</Link></li>
            </ul>
          </div>
          <div>
            <div className="kpi-label">Science & Platform</div>
            <ul className="gpi-footer-list">
              <li><Link to="/research">Research</Link></li>
              <li><Link to="/data-methodology">Data & Methodology</Link></li>
              <li><Link to="/about">About</Link></li>
              <li><Link to="/contact">Contact</Link></li>
            </ul>
          </div>
          <div>
            <div className="kpi-label">Governance</div>
            <ul className="gpi-footer-list">
              <li><Link to="/privacy-policy">Privacy Policy</Link></li>
              <li><Link to="/terms">Terms of Use</Link></li>
            </ul>
          </div>
        </div>
      </div>

      <div className="gpi-footer-bottom">
        <span>Ghost Population Intelligence · Label-Free Mode (CAL/BLIND Isolated)</span>
        <span>120 Monitoring Sites · 10 Indicator Species · Waves W0–W3</span>
      </div>
    </footer>
  );
}
