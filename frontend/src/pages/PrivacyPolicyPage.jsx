import React from 'react';
import { Link } from 'react-router-dom';
import Card from '../components/ui/Card';

export default function PrivacyPolicyPage() {
  return (
    <main className="gpi-page-container ui-interactive">
      <div className="chapter-index">Governance · Privacy Policy</div>
      <h1 className="display-headline" style={{ maxWidth: '20ch', marginBottom: '0.85rem' }}>
        Privacy Policy & <em>Data Handling</em>
      </h1>
      <p className="story-copy" style={{ marginBottom: '2rem' }}>
        This notice describes the verified technical data-handling behaviour of the Ghost
        Population Intelligence application as currently implemented in this repository. Items
        requiring deployment-specific confirmation by the project owner are marked clearly.
      </p>

      <div className="two-col" style={{ marginBottom: '1.5rem', alignItems: 'start' }}>
        <Card eyebrow="1. Verified Technical Behaviour" title="Client Storage, Cookies & Analytics">
          <ul className="gpi-bullet-list">
            <li><strong>No cookies or browser storage:</strong> The front-end codebase does not set cookies, <code>localStorage</code>, or <code>sessionStorage</code> entries.</li>
            <li><strong>No analytics trackers:</strong> No third-party analytics scripts or behavioural telemetry SDKs are installed.</li>
            <li><strong>Read-only ecological API requests:</strong> The browser sends <code>GET</code> requests to the local FastAPI backend (<code>/api/overview</code>, <code>/api/coefficients</code>, <code>/api/sites</code>, <code>/api/ranking</code>, <code>/api/trajectories</code>) to display ecological model outputs.</li>
            <li><strong>Reference label isolation:</strong> <code>reference_occupancy_isolated.csv</code> is never loaded or served by the web API.</li>
          </ul>
        </Card>

        <Card eyebrow="2. Contact Form & Third-Party Requests" title="External Connections">
          <ul className="gpi-bullet-list">
            <li><strong>Contact form (<code>/contact</code>):</strong> Currently operates strictly as a local front-end validation preview. Submitted form fields remain in browser memory only and are not sent to a backend or stored.</li>
            <li><strong>Google Fonts:</strong> <code>frontend/index.html</code> loads <code>Instrument Serif</code>, <code>Inter</code>, and <code>JetBrains Mono</code> from <code>fonts.googleapis.com</code> and <code>fonts.gstatic.com</code>, which exposes standard HTTP request metadata (such as IP address and User-Agent) to Google when fetched.</li>
            <li><strong>Local 3D assets:</strong> All <code>.glb</code> models are served locally from <code>/assets/models/</code>.</li>
          </ul>
        </Card>
      </div>

      <Card eyebrow="3. Owner Confirmation Required Before Production Deployment" title="Items Pending Project-Owner Review">
        <ul className="gpi-bullet-list">
          <li><strong>Hosting & server logs:</strong> If deployed to a public server or cloud host, standard web-server access logs, TLS termination, and retention periods must be configured and documented by the project owner.</li>
          <li><strong>Contact & data-submission workflows:</strong> If a real email relay or form-submission backend is connected in the future, this policy must be updated with retention, deletion, and controller contact details.</li>
          <li><strong>Legal compliance:</strong> This local workbench makes no claim of formal GDPR, CCPA, or institutional privacy certification.</li>
        </ul>
        <p className="gpi-prose" style={{ marginTop: '0.9rem' }}>
          See also <Link to="/terms" style={{ color: 'var(--accent-emerald)' }}>Terms of Use</Link> and{' '}
          <Link to="/data-methodology" style={{ color: 'var(--accent-emerald)' }}>Data & Methodology</Link>.
        </p>
      </Card>
    </main>
  );
}
