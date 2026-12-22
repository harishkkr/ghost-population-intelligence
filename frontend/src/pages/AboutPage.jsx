import React from 'react';
import { ArrowRight } from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';

export default function AboutPage() {
  return (
    <main className="gpi-page-container ui-interactive">
      <div className="chapter-index">Platform · About</div>
      <h1 className="display-headline" style={{ maxWidth: '20ch', marginBottom: '0.85rem' }}>
        Scientifically honest <em>biodiversity</em> intelligence.
      </h1>
      <p className="story-copy" style={{ marginBottom: '2rem' }}>
        Ghost Population Intelligence was built to solve a critical ecological monitoring mistake:
        confusing imperfect sensor detection with real wildlife disappearance.
      </p>

      <div className="two-col" style={{ marginBottom: '1.5rem', alignItems: 'start' }}>
        <Card eyebrow="Mission & Vision" title="Why This Platform Exists">
          <p className="gpi-prose">
            Acoustic recorders and trail cameras frequently miss cryptic or low-density species due
            to rain, ambient noise, canopy obstruction, reduced battery/active minutes, or firmware
            changes. When conservation teams treat raw non-detections as confirmed absence, living
            populations—ghost populations—can be overlooked.
          </p>
          <p className="gpi-prose" style={{ marginTop: '0.75rem' }}>
            Our mission is to pair rigorous occupancy-detection statistics (ψ vs. p) with an
            immersive 3D woodland observatory and budget-aware field verification tools.
          </p>
        </Card>

        <Card eyebrow="Core Objectives" title="Scientific & Conservation Commitments">
          <ul className="gpi-bullet-list">
            <li>Never interpret a non-detection alone as species absence or local extinction.</li>
            <li>Distinguish genuine non-detections from zero-effort or failed-sensor missingness.</li>
            <li>Separate ecological occupancy drivers (ψ) from survey detection drivers (p).</li>
            <li>Prioritize limited field-audit budgets toward the highest conservation uncertainty.</li>
            <li>Keep held-out reference labels strictly isolated from modeling features.</li>
          </ul>
        </Card>
      </div>

      <Card eyebrow="Platform Capabilities" title="Integrated Architecture">
        <div className="kpi-grid" style={{ maxWidth: '100%', marginTop: '0.75rem', marginBottom: '1.25rem' }}>
          <div style={{ padding: '0.85rem', borderRadius: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
            <div className="kpi-label">Data Foundation</div>
            <p className="gpi-prose">Non-destructive ingestion, duplicate conflict auditing, and leakage-guarded tables.</p>
          </div>
          <div style={{ padding: '0.85rem', borderRadius: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
            <div className="kpi-label">3D Observatory</div>
            <p className="gpi-prose">Three.js woodland with LiDAR point clouds, wildlife GLBs, and trunk-mounted camera traps.</p>
          </div>
          <div style={{ padding: '0.85rem', borderRadius: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
            <div className="kpi-label">Audit Optimizer</div>
            <p className="gpi-prose">FastAPI-backed exact 0-1 knapsack solver for real-time verification budgeting.</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Button to="/observatory" variant="primary">Explore Observatory <ArrowRight size={14} /></Button>
          <Button to="/research" variant="secondary">Read Research Findings</Button>
          <Button to="/data-methodology" variant="secondary">View Methodology</Button>
        </div>
      </Card>
    </main>
  );
}
