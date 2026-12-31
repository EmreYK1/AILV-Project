// src/pages/core/NotFoundPage.tsx
// Hinweisseite für unbekannte Adressen.
import React from 'react';
import { Link } from 'react-router-dom';

export const NotFoundPage: React.FC = () => (
  <div className="page">
    <h1 className="page-title">Seite nicht gefunden</h1>
    <p className="page-description">Unter dieser Adresse gibt es keine Seite.</p>
    <div className="page-status-actions">
      <Link to="/" className="primary-button">Zur Startseite</Link>
    </div>
  </div>
);
