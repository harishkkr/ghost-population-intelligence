import React from 'react';
import { Link } from 'react-router-dom';
import Card from '../components/ui/Card';

export default function TermsPage() {
  return (
    <main className="gpi-page-container ui-interactive">
      <div className="chapter-index">Governance · Terms of Use</div>
      <h1 className="display-headline" style={{ maxWidth: '20ch', marginBottom: '0.85rem' }}>
        Terms of Use & <em>Scientific Disclaimers</em>
      </h1>
      <p className="story-copy" style={{ marginBottom: '2rem' }}>
        These terms govern the use of the Ghost Population Intelligence software interface and its
        ecological modeling outputs. Legal entity, jurisdiction, and formal liability clauses are
        marked for review by the project owner and legal counsel prior to public release.
      </p>

      <div className="two-col" style={{ marginBottom: '1.5rem', alignItems: 'start' }}>
        <Card eyebrow="1. Purpose & Scientific Limitations" title="Permitted Use & Non-Detection Rule">
          <ul className="gpi-bullet-list">
            <li><strong>Platform purpose:</strong> Ghost Population Intelligence is an analytical and visualization workbench for exploring occupancy probability (ψ), detection probability (p), and budget-constrained field verification rankings.</li>
            <li><strong>No guarantee of presence or absence:</strong> A sensor non-detection does <strong>not</strong> constitute proof of species absence or local extinction. All occupancy estimates carry statistical uncertainty and depend on survey effort and model assumptions.</li>
            <li><strong>Field verification advisory:</strong> Knapsack audit rankings are decision-support estimates and should be reviewed by qualified ecologists before allocating field resources.</li>
          </ul>
        </Card>

        <Card eyebrow="2. Data, Attribution & Third-Party Assets" title="Intellectual Property & Models">
          <ul className="gpi-bullet-list">
            <li><strong>Project ownership:</strong> Application code, pipeline modules, and analytical outputs belong to the Ghost Population Intelligence project owner (formal legal entity and jurisdiction to be specified by the owner).</li>
            <li><strong>Third-party 3D assets & fonts:</strong> Downloaded wildlife <code>.glb</code> models (including <code>deer_non-commercial.glb</code>) and Google Fonts remain subject to their respective original licenses; commercial redistribution of non-commercial assets is prohibited unless separately licensed.</li>
            <li><strong>External links:</strong> No external third-party service integrations are embedded beyond Google Fonts stylesheet loading.</li>
          </ul>
        </Card>
      </div>

      <Card eyebrow="3. Limitation of Liability (Draft for Legal Review)" title="Warranty & Liability Disclaimer">
        <p className="gpi-prose">
          This software and its statistical outputs are provided on an &ldquo;as is&rdquo; and
          &ldquo;as available&rdquo; basis for research and ecological decision support, without
          warranties of any kind regarding fitness for regulatory, legal, or conservation-compliance
          decisions. To the extent permitted by applicable law, the project owner and contributors
          shall not be liable for indirect or consequential damages arising from reliance on
          modeled occupancy or ranking outputs. <em>(Placeholder clause — requires formal review
          for governing law, jurisdiction, and entity details before public deployment.)</em>
        </p>
        <p className="gpi-prose" style={{ marginTop: '0.9rem' }}>
          Related: <Link to="/privacy-policy" style={{ color: 'var(--accent-emerald)' }}>Privacy Policy</Link> ·{' '}
          <Link to="/contact" style={{ color: 'var(--accent-emerald)' }}>Contact</Link>
        </p>
      </Card>
    </main>
  );
}
