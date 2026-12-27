// Bestätigt die E-Mail-Adresse. Token wird aus dem URL-Parameter ?token=... gelesen.

import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ErrorBanner } from '../../components/shared';
import { useVerifyEmail } from '../../hooks/auth/useVerifyEmail';

export const VerifyEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { isVerified, error } = useVerifyEmail(searchParams.get('token') ?? '');

  return (
    <div className="page page--auth">
      <h1 className="page-title">E-Mail-Adresse bestätigen</h1>
      <div className="card form">
        {!isVerified && !error && <p role="status">Einen Moment bitte…</p>}
        {isVerified && <p role="status">Danke, Ihre E-Mail-Adresse ist bestätigt.</p>}
        <ErrorBanner message={error} />
        {error && <p>Wenn Sie angemeldet sind, können Sie in der App einen neuen Link anfordern.</p>}
        <p className="auth-links">
          <Link to="/">Weiter zur App</Link>
        </p>
      </div>
    </div>
  );
};
