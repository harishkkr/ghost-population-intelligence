import React from 'react';
import { useEcologicalData } from '../context/EcologicalDataContext';
import BudgetRankerPanel from '../components/BudgetRankerPanel';
import Card from '../components/ui/Card';
import { ErrorState } from '../components/ui/StateBanner';

export default function FieldAuditPage() {
  const {
    rankingData,
    budget,
    setBudget,
    regionFilter,
    setRegionFilter,
    loadingRank,
    setSelectedSiteId,
    apiError,
  } = useEcologicalData();

  const regionSummary = rankingData?.region_summary ?? [];

  return (
    <main className="gpi-page-container ui-interactive">
      <div className="chapter-index">04 · Budget-Constrained Field Verification</div>
      <h1 className="display-headline" style={{ maxWidth: '22ch', marginBottom: '0.85rem' }}>
        Optimal field-audit <em>prioritization</em>.
      </h1>
      <p className="story-copy" style={{ marginBottom: '1.75rem' }}>
        Adjust the field verification budget to solve an exact 0-1 knapsack optimization over all
        120 monitoring sites using conservation-weighted posterior uncertainty, ghost-population
        ambiguity, and possible-loss verification value. Click any site row to inspect its{' '}
        <code>/api/sites/{'{site_id}'}</code> 10-species trajectory dossier.
      </p>

      {apiError && (
        <div style={{ marginBottom: '1.25rem' }}>
          <ErrorState message={apiError} />
        </div>
      )}

      {regionSummary.length > 0 && (
        <div className="kpi-grid" style={{ maxWidth: '100%', marginBottom: '1.5rem' }}>
          {regionSummary.map((r) => (
            <Card key={r.region} eyebrow={`Region · ${r.n_sites} Sites`}>
              <div className="kpi-value" style={{ fontSize: '1.9rem' }}>{r.region}</div>
              <div className="kpi-note" style={{ lineHeight: 1.6 }}>
                Verification Value: <strong>{r.total_verification_value.toFixed(1)}</strong> · Total Cost: {r.total_audit_cost}
                <br />
                Mean ψ_W3: {(r.mean_psi_post_w3 * 100).toFixed(1)}% · Mean eff p: {(r.mean_effective_p_w3 * 100).toFixed(1)}%
                <br />
                <span style={{ color: 'var(--accent-amber)' }}>Ghosts: {r.total_ghost_candidates}</span> ·{' '}
                <span style={{ color: 'var(--accent-rose)' }}>Poss. Loss: {r.total_possible_losses}</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <BudgetRankerPanel
        budget={budget}
        onBudgetChange={setBudget}
        regionFilter={regionFilter}
        onRegionChange={setRegionFilter}
        rankingData={rankingData}
        onSelectSite={(site) => setSelectedSiteId(site.site_id)}
        loading={loadingRank}
      />
    </main>
  );
}
