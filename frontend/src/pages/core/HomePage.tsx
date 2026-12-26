// Startseite: Gäste sehen, was die App macht, angemeldete Lehrende ihre Übersicht.
import React from 'react';
import { ExampleSheet, HomeOverview, StartActions } from '../../components/home';
import { useAuth } from '../../context/AuthContext';

export const HomePage: React.FC = () => {
  const { isAuthenticated } = useAuth();

  if (isAuthenticated) return <HomeOverview />;

  return (
    <div className="home">
      <div>
        <h1 className="home-title">Aus Ihren Unterlagen werden Prüfungsfragen und Folien</h1>
        <p className="home-description">
          Geben Sie ein Thema an oder laden Sie ein PDF hoch. Die KI erstellt einen Entwurf, den Sie
          prüfen, bearbeiten und exportieren.
        </p>
        <StartActions />
      </div>
      <div className="home-stage">
        <ExampleSheet />
      </div>
    </div>
  );
};
