// src/components/shared/ErrorBoundary.tsx
// Fängt Fehler beim Rendern einer Seite ab, damit Kopfzeile und Navigation nutzbar bleiben.

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Fehler beim Anzeigen der Seite:', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="page" role="alert">
        <h1 className="page-title">Etwas ist schiefgelaufen</h1>
        <p className="page-description">Diese Seite konnte nicht angezeigt werden.</p>
        <div className="page-status-actions">
          <button type="button" className="primary-button" onClick={() => window.location.reload()}>
            Seite neu laden
          </button>
          <Link to="/" className="secondary-button">Zur Startseite</Link>
        </div>
      </div>
    );
  }
}
