import React from 'react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { ErrorState, LoadingState } from '../components/ui/StateBanner';
import { useEcologicalData } from '../context/EcologicalDataContext';

export default function RoutePlaceholderPage({ title, section, routePath, description, hasWebGL = false }) {
  const { loadingOverview, apiError } = useEcologicalData();

  return (
    <main className="gpi-page-container ui-interactive">
      <div className="chapter-index">{section} · {routePath}</div>
      <h1 className="display-headline" style={{ maxWidth: '20ch', marginBottom: '1rem' }}>
        {title}
      </h1>
      <p className="story-copy" style={{ marginBottom: '2rem' }}>
        {description}
      </p>

      {apiError && (
        <div style={{ marginBottom: '1.25rem' }}>
          <ErrorState message={apiError} />
        </div>
      )}

      {loadingOverview && !apiError && (
        <div style={{ marginBottom: '1.25rem' }}>
          <LoadingState />
        </div>
      )}

      <Card eyebrow="Phase 1 Architecture Scaffold" title="Route & Layout Foundation Ready">
        <p style={{ color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: '1.25rem' }}>
          This route is wired into the shared layout shell, breadcrumbs, global search, and
          ecological data context. {hasWebGL ? 'The 3D forest, wildlife & camera-trap scene remains active behind this view.' : 'WebGL rendering is paused on this page for performance.'}
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Button to="/" variant="primary">Return to 3D Home</Button>
          <Button to="/observatory" variant="secondary">3D Observatory</Button>
        </div>
      </Card>
    </main>
  );
}
