// src/hooks/auth/useLoginRedirect.ts
// Liest aus, was andere Seiten der Anmeldeseite mitgeben: Ziel, Erfolgsmeldung und Benutzername.

import { useLocation } from 'react-router-dom';

interface RedirectLocation {
  pathname?: string;
  search?: string;
  hash?: string;
}

interface LoginLocationState {
  from?: RedirectLocation;
  notice?: string;
  username?: string;
}

interface UseLoginRedirectReturn {
  notice: string | null;
  username: string;
  redirectPath: string | null;
  redirectLabel: string | null;
}

function getRedirectLabel(pathname?: string): string | null {
  if (!pathname) {
    return null;
  }

  if (pathname.startsWith('/slides/archive/')) {
    return 'das Foliendeck im Folienarchiv';
  }

  const pageNames: Record<string, string> = {
    '/generate': 'die Fragengenerierung',
    '/slides/generate': 'die Foliengenerierung',
    '/archive': 'das Fragenarchiv',
    '/slides/archive': 'das Folienarchiv',
    '/change-password': 'die Passwortänderung',
  };

  return pageNames[pathname] ?? 'die angeforderte Seite';
}

export function useLoginRedirect(): UseLoginRedirectReturn {
  const location = useLocation();
  const state = location.state as LoginLocationState | null;
  const redirectedFrom = state?.from;
  const redirectPath = redirectedFrom
    ? `${redirectedFrom.pathname ?? '/'}${redirectedFrom.search ?? ''}${redirectedFrom.hash ?? ''}`
    : null;

  return {
    notice: state?.notice ?? null,
    username: state?.username ?? '',
    redirectPath,
    redirectLabel: getRedirectLabel(redirectedFrom?.pathname),
  };
}
