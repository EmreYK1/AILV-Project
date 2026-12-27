// src/hooks/auth/useCurrentUsername.ts
// Name des angemeldeten Benutzers für die Anzeige in der Navigation.

import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getCurrentUser } from '../../services/authApi';

export function useCurrentUsername(): string | null {
  const { token } = useAuth();
  const [username, setUsername] = useState<string | null>(null);

  useEffect(
    function loadUsername() {
      setUsername(null);
      if (!token) return;
      let isCancelled = false;
      getCurrentUser()
        .then((user) => {
          if (!isCancelled) setUsername(user.username);
        })
        .catch((error) => console.error('Fehler beim Laden des Benutzers:', error));
      return () => {
        isCancelled = true;
      };
    },
    [token]
  );

  return username;
}
