import { useState } from 'react';
import { getUserFriendlyMessage } from '../../error-handling/errorMappers';
import { resendVerificationEmail } from '../../services/authApi';

export function useResendVerification() {
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function resend(): Promise<void> {
    setIsSending(true);
    setMessage(null);
    try {
      await resendVerificationEmail();
      setMessage('Wir haben Ihnen einen neuen Link gesendet. Sehen Sie bitte auch im Spam-Ordner nach.');
    } catch (error) {
      setMessage(getUserFriendlyMessage(error));
    } finally {
      setIsSending(false);
    }
  }

  return { isSending, message, resend };
}
