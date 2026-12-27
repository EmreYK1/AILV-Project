// src/components/ProtectedRoute.tsx
// Schuetzt Seiten vor unberechtigtem Zugriff und leitet Gaeste auf die Login-Seite um
import { useRef } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isAuthenticated, logoutState } = useAuth();
  const wasAuthenticated = useRef(isAuthenticated);
  const location = useLocation();

  // Nicht eingeloggte Nutzer werden auf /login umgeleitet.
  if (!isAuthenticated) {
    // Wer sich hier selbst abmeldet, soll nach der nächsten Anmeldung nicht wieder hier landen.
    const state = wasAuthenticated.current && logoutState ? logoutState : { from: location };
    return <Navigate to="/login" replace state={state} />;
  }

  return <>{children}</>;
}
