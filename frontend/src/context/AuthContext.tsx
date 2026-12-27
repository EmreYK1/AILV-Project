// src/context/AuthContext.tsx
// Zentraler Auth-Context fuer Token, Login, Logout und eine konsistente Login-UX in der ganzen App
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { AuthContextValue } from '../types/auth';
import { setUnauthorizedHandler } from '../services/apiClient';
import { refreshSession } from '../services/authApi';

// Fester Schluessel, unter dem der Token im localStorage liegt.
const AUTH_TOKEN_STORAGE_KEY = 'authToken';
const MIN_REFRESH_DELAY_MS = 60_000;

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface AuthProviderProps {
  children: React.ReactNode;
}

// Liest aus dem JWT-Payload, wie lange der Token noch gilt. Unlesbare Tokens gelten als abgelaufen.
function getRemainingMs(token: string): number {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.exp * 1000 - Date.now();
  } catch {
    return 0;
  }
}

// Liest beim Start einen gespeicherten Token aus dem Browser – abgelaufene Tokens werden sofort verworfen.
function getStoredToken(): string | null {
  const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);

  if (token && getRemainingMs(token) <= 0) {
    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    return null;
  }

  return token;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [token, setToken] = useState<string | null>(getStoredToken);
  const [logoutState, setLogoutState] = useState<AuthContextValue['logoutState']>(null);

  // Speichert den Token dauerhaft und aktualisiert sofort den React-State.
  function login(nextToken: string): void {
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, nextToken);
    setToken(nextToken);
  }

  // Entfernt den Token aus Speicher und State, also ein sauberer Logout.
  function logout(notice?: string): void {
    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    setToken(null);
    setLogoutState({ notice });
  }

  // Bei 401-Antworten vom Backend ist die Anmeldung abgelaufen.
  useEffect(function () {
    setUnauthorizedHandler(() => {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      setToken(null);
      setLogoutState(null);
    });
  }, []);

  // Verlaengert die Anmeldung nach der halben Laufzeit, damit bei der Arbeit nichts verloren geht.
  useEffect(function keepSessionAlive() {
    if (!token) return;
    let isActive = true;
    let timer: ReturnType<typeof setTimeout>;

    function scheduleRefresh(currentToken: string): void {
      const delay = Math.max(getRemainingMs(currentToken) / 2, MIN_REFRESH_DELAY_MS);
      timer = setTimeout(async () => {
        let nextToken = currentToken;
        try {
          nextToken = (await refreshSession()).access_token;
        } catch (error) {
          console.error('Anmeldung konnte nicht verlängert werden:', error);
        }
        if (!isActive) return;
        // Nur im Speicher: apiClient liest ihn dort, ein neuer State würde alle Seiten neu laden lassen.
        localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, nextToken);
        scheduleRefresh(nextToken);
      }, delay);
    }

    scheduleRefresh(token);
    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, [token]);

  // Dieses Objekt wird spaeter allen Kind-Komponenten ueber den Context bereitgestellt.
  function createAuthContextValue(): AuthContextValue {
    return {
      token,
      isAuthenticated: Boolean(token),
      logoutState,
      login,
      logout,
    };
  }

  const value = useMemo<AuthContextValue>(createAuthContextValue, [token, logoutState]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  // Schuetzt davor, den Hook ausserhalb des Providers zu verwenden.
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}
