import { useEffect, useState } from 'react';
import { getUserFriendlyMessage } from '../../error-handling/errorMappers';
import { verifyEmail } from '../../services/authApi';

export function useVerifyEmail(token: string) {
  const [isVerified, setIsVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    function verify() {
      let isCancelled = false;
      verifyEmail(token)
        .then(() => {
          if (!isCancelled) setIsVerified(true);
        })
        .catch((reason) => {
          if (!isCancelled) setError(getUserFriendlyMessage(reason));
        });
      return () => {
        isCancelled = true;
      };
    },
    [token]
  );

  return { isVerified, error };
}
