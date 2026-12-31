// src/pages/LoginPage.tsx
// Anmeldeseite. Führt danach zur ursprünglich gewünschten Seite, sonst zur Startseite.

import { Link, useNavigate } from 'react-router-dom';
import { AuthField, AuthForm } from '../../components/auth';
import { useLoginForm } from '../../hooks/auth/useLoginForm';
import { useLoginRedirect } from '../../hooks/auth/useLoginRedirect';

export function LoginPage() {
  const navigate = useNavigate();
  const { redirectPath, redirectLabel, notice, username } = useLoginRedirect();

  const { formValues, errors, submitError, isLoading, handleInputChange, handleBlur, handleSubmit } = useLoginForm({
    initialUsername: username,
    onSuccess: () => navigate(redirectPath ?? '/'),
  });

  return (
    <div className="page page--auth">
      <h1 className="page-title">Anmelden</h1>
      <p className="page-description">
        Melden Sie sich an, um Fragen und Folien zu erstellen.
      </p>

      {notice && (
        <div className="success-banner" role="status">
          {notice}
        </div>
      )}

      {redirectLabel && (
        <div className="info-banner" role="status">
          <div className="info-banner-content">
            Bitte melden Sie sich an, um <strong>{redirectLabel}</strong> zu öffnen.
          </div>
        </div>
      )}

      <AuthForm
        onSubmit={handleSubmit}
        submitLabel="Anmelden"
        loadingLabel="Anmeldung läuft…"
        isLoading={isLoading}
        submitError={submitError}
        links={
          <>
            <Link to="/forgot-password">Passwort vergessen?</Link>
            <span>Noch kein Konto? <Link to="/register">Zur Registrierung</Link></span>
          </>
        }
      >
        <AuthField
          name="username"
          label="Benutzername"
          type="text"
          value={formValues.username}
          onChange={handleInputChange}
          onBlur={handleBlur}
          autoComplete="username"
          error={errors.username}
          autoFocus={!username}
        />
        <AuthField
          name="password"
          label="Passwort"
          type="password"
          value={formValues.password}
          onChange={handleInputChange}
          onBlur={handleBlur}
          autoComplete="current-password"
          error={errors.password}
          autoFocus={Boolean(username)}
        />
      </AuthForm>
    </div>
  );
}
