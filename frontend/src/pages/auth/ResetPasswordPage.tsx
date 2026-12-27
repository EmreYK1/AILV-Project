// Neues Passwort setzen. Token wird aus dem URL-Parameter ?token=... gelesen.

import React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthField, AuthForm } from '../../components/auth';
import { PASSWORD_CHANGED_NOTICE } from '../../constants/authConstants';
import { useResetPasswordForm } from '../../hooks/auth/useResetPasswordForm';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') ?? '';

  const { formValues, errors, submitError, isLoading, handleInputChange, handleBlur, handleSubmit } =
    useResetPasswordForm({
      token,
      onSuccess: () => navigate('/login', { state: { notice: PASSWORD_CHANGED_NOTICE } }),
    });

  // Kein Token im URL – der Link ist unvollständig oder wurde falsch aufgerufen.
  if (!token) {
    return (
      <div className="page page--auth">
        <h1 className="page-title">Ungültiger Link</h1>
        <div className="card">
          <p>Dieser Link ist ungültig. Bitte fordern Sie einen neuen an.</p>
          <p className="auth-links">
            <Link to="/forgot-password">Neuen Link anfordern</Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="page page--auth">
      <h1 className="page-title">Neues Passwort setzen</h1>
      <p className="page-description">
        Danach melden Sie sich mit dem neuen Passwort an.
      </p>

      <AuthForm
        onSubmit={handleSubmit}
        submitLabel="Passwort speichern"
        loadingLabel="Passwort wird gespeichert…"
        isLoading={isLoading}
        submitError={submitError}
        links={<span>Link abgelaufen? <Link to="/forgot-password">Neuen Link anfordern</Link></span>}
      >
        <AuthField
          name="newPassword"
          label="Neues Passwort"
          type="password"
          value={formValues.newPassword}
          onChange={handleInputChange}
          onBlur={handleBlur}
          autoComplete="new-password"
          error={errors.newPassword}
          helper="Mindestens 8 Zeichen, am besten mit Ziffern und Sonderzeichen."
          showStrength
          autoFocus
        />
        <AuthField
          name="confirmPassword"
          label="Neues Passwort bestätigen"
          type="password"
          value={formValues.confirmPassword}
          onChange={handleInputChange}
          onBlur={handleBlur}
          autoComplete="new-password"
          error={errors.confirmPassword}
        />
      </AuthForm>
    </div>
  );
};
