import React from 'react';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';

export default function NotFoundPage() {
  return (
    <main className="gpi-page-container ui-interactive">
      <div className="chapter-index">404 · Signal Not Found</div>
      <h1 className="display-headline" style={{ maxWidth: '16ch' }}>
        Route <em>outside</em> survey bounds.
      </h1>
      <Card eyebrow="Navigation Recovery">
        <p style={{ color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: '1.25rem' }}>
          The requested page does not exist in Ghost Population Intelligence. Return to the main
          3D observatory or explore the ecological intelligence routes.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Button to="/" variant="primary">Return Home</Button>
          <Button to="/observatory" variant="secondary">Open Observatory</Button>
        </div>
      </Card>
    </main>
  );
}
