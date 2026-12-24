import React, { Component } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <main className="gpi-page-container ui-interactive">
          <div className="glass-card" style={{ maxWidth: '640px', margin: '2rem auto', padding: '1.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#ff5b6e', marginBottom: '0.75rem' }}>
              <AlertTriangle size={20} />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', letterSpacing: '0.08em' }}>
                ROUTE RENDER ERROR
              </span>
            </div>
            <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.35rem' }}>Unable to display this page</h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.55, marginBottom: '1rem' }}>
              {this.state.error?.message || 'An unexpected runtime or module-loading error occurred.'}
            </p>
            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="gpi-btn gpi-btn-primary"
                onClick={() => {
                  this.setState({ error: null });
                  window.location.reload();
                }}
              >
                <RotateCcw size={14} />
                <span>Reload Page</span>
              </button>
              <Link
                to="/"
                className="gpi-btn gpi-btn-secondary"
                onClick={() => this.setState({ error: null })}
                style={{ textDecoration: 'none' }}
              >
                Back to Home
              </Link>
            </div>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
