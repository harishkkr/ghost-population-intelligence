import React from 'react';
import { useEcologicalData } from '../context/EcologicalDataContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { ErrorState, LoadingState } from '../components/ui/StateBanner';

export default function DataMethodologyPage() {
  const { overview, loadingOverview, apiError } = useEcologicalData();
  const warnings = overview?.warnings ?? [];

  return (
    <main className="gpi-page-container ui-interactive">
      <div className="chapter-index">Science · Data & Methodology</div>
      <h1 className="display-headline" style={{ maxWidth: '22ch', marginBottom: '0.85rem' }}>
        Scientific pipeline & <em>leakage-free</em> modeling.
      </h1>
      <p className="story-copy" style={{ marginBottom: '2rem' }}>
        Every metric in Ghost Population Intelligence flows through a reproducible Python pipeline
        that preserves raw values, separates occupancy (ψ) from detection (p) covariates, and
        strictly isolates held-out reference occupancy labels.
      </p>

      {apiError && (
        <div style={{ marginBottom: '1.25rem' }}>
          <ErrorState message={apiError} />
        </div>
      )}
      {loadingOverview && !apiError && <LoadingState message="Loading methodology metadata..." />}

      <div className="two-col" style={{ marginBottom: '1.5rem', alignItems: 'start' }}>
        <Card eyebrow="1. Source Data Structure" title="6 Untouched Raw Tables (datasets/)">
          <ul className="gpi-bullet-list">
            <li><strong>sites.csv:</strong> 120 monitoring sites across NORTH, CENTRAL, and SOUTH (40 each) with elevation, initial canopy, isolation, and integer <code>audit_cost</code>.</li>
            <li><strong>species.csv:</strong> 10 indicator species (<code>SP01</code>–<code>SP10</code>) across 5 guilds with audio/camera suitability and conservation weights.</li>
            <li><strong>habitat_by_wave.csv:</strong> 480 unique (site, wave) records across W0–W3 (canopy fraction, fragmentation, disturbance, water availability).</li>
            <li><strong>surveys.csv:</strong> 5,760 unique surveys (12 replicates per site-wave across audio/camera, F1/F2 firmware, dawn/day/night).</li>
            <li><strong>detector_outputs.csv:</strong> 57,600 unique (survey, species) records with detection status, model scores, and event counts.</li>
            <li><strong>reference_occupancy_isolated.csv:</strong> Kept strictly isolated from all features, API responses, and model training (CAL/BLIND allocation unknown).</li>
          </ul>
        </Card>

        <Card eyebrow="2. Concept Separation" title="Marginal Maximum Likelihood (ψ, p)">
          <p className="gpi-prose">
            Our estimator (<code>backend/modeling/occupancy_model.py</code>) fits joint logistic
            regressions for ecological occupancy <strong>ψ</strong> and conditional detection{' '}
            <strong>p</strong> via L-BFGS-B with L2 regularization and Hessian standard errors:
          </p>
          <ul className="gpi-bullet-list" style={{ marginTop: '0.65rem' }}>
            <li><strong>ψ covariates (ecological state):</strong> elevation, initial canopy & isolation, wave-level canopy, fragmentation, disturbance, water availability, region, wave, and species ID.</li>
            <li><strong>p covariates (observation process):</strong> log active minutes, effort fraction, modality (audio/camera), firmware (F1/F2), time of day, noise, obstruction, rain, guild, and modality suitability.</li>
            <li><strong>Zero-effort isolation:</strong> 4,430 detector rows with <code>active_minutes = 0</code> are classified as <code>missing_zero_effort</code> and excluded from the detection likelihood.</li>
          </ul>
        </Card>
      </div>

      <div className="two-col" style={{ marginBottom: '1.5rem', alignItems: 'start' }}>
        <Card eyebrow="3. Wave Decomposition" title="W0 → W3 Trajectory Classification">
          <p className="gpi-prose">
            For each of the 1,200 (site, species) pairs, <code>decomposition.py</code> compares
            baseline Wave W0 against Wave W3:
          </p>
          <ul className="gpi-bullet-list" style={{ marginTop: '0.65rem' }}>
            <li><strong>persisting_detected:</strong> Detected in Wave W3.</li>
            <li><strong>ghost_candidate_low_detectability:</strong> Undetected in W3 while posterior occupancy remains ≥ 35%.</li>
            <li><strong>possible_local_loss_high_p:</strong> Detected in W0, undetected in W3 with posterior &lt; 35% under effective wave p ≥ 50%.</li>
            <li><strong>likely_unoccupied_high_p / uncertain_non_detection:</strong> Remaining undetected pairs partitioned by effective wave p.</li>
          </ul>
        </Card>

        <Card eyebrow="4. Verification Ranking" title="Exact 0-1 Knapsack Audit Ranker">
          <p className="gpi-prose">
            <code>audit_ranker.py</code> aggregates conservation-weighted posterior uncertainty (50%),
            ghost-population score (35%), and uncertain apparent-loss signal (15%) into a
            per-site verification value, then solves an exact dynamic-programming 0-1 knapsack over
            integer <code>audit_cost</code> for any user-selected budget.
          </p>
        </Card>
      </div>

      <Card
        eyebrow="5. Known Limitations & Data-Quality Warnings"
        title={`Verified Pipeline Warnings (${warnings.length} Total: ${overview?.warning_summary?.scientific_anomalies ?? 16} Scientific · ${overview?.warning_summary?.configuration_notices ?? 2} Config)`}
      >
        <ul className="gpi-bullet-list" style={{ marginBottom: '1rem' }}>
          <li><strong>Missing CAL / BLIND allocation:</strong> No split metadata exists in the workspace; reference labels remain strictly isolated.</li>
          <li><strong>Missing timestamps & coordinates:</strong> Waves W0–W3 lack calendar dates and sites lack lat/lon coordinates.</li>
          <li><strong>Raw anomalies preserved & flagged:</strong> 12 habitat duplicates, 104 survey duplicates, 1,037 detector duplicates, 19 negative survey durations, 15 over-scheduled durations, 263 percentage-encoded scores, and out-of-range values (-0.25, 1.27, -0.12, 1.14) are all logged in <code>data_quality_report.md</code>.</li>
        </ul>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Button to="/bias-engine" variant="primary">Inspect Bias Engine</Button>
          <Button to="/field-audit" variant="secondary">Open Field Audit</Button>
        </div>
      </Card>
    </main>
  );
}
