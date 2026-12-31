// src/components/GuestRoute.tsx
// Leitet eingeloggte Nutzer von Gaest-Seiten (Login, Registrierung) auf die angeforderte Seite oder die Startseite um
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLoginRedirect } from '../../hooks/auth/useLoginRedirect';

interface GuestRouteProps {
  children: React.ReactNode;
}

export function GuestRoute({ children }: GuestRouteProps) {
  const { isAuthenticated } = useAuth();
  const { redirectPath } = useLoginRedirect();

  // Bereits eingeloggte Nutzer brauchen diese Seite nicht mehr.
  if (isAuthenticated) {
    return <Navigate to={redirectPath ?? '/'} replace />;
  }

  return <>{children}</>;
}
