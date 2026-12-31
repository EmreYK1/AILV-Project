import { Link } from 'react-router-dom';
import { useResendVerification } from '../../hooks/auth/useResendVerification';

export function EmailConfirmationBanner({ email }: { email: string }) {
  const { isSending, message, resend } = useResendVerification();

  return (
    <div className="info-banner email-confirmation">
      <p>
        Bitte bestätigen Sie Ihre E-Mail-Adresse <strong>{email}</strong> über den Link in unserer
        E-Mail. An diese Adresse geht auch der Link, falls Sie Ihr Passwort vergessen.
      </p>
      <div className="email-confirmation__actions">
        <button type="button" className="secondary-button" onClick={resend} disabled={isSending}>
          {isSending ? 'Wird gesendet…' : 'Link erneut senden'}
        </button>
        <Link to="/change-email">Adresse ändern</Link>
      </div>
      <p role="status">{message}</p>
    </div>
  );
}
