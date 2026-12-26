// Passwort vergessen. Zeigt nach Absenden immer eine Erfolgsmeldung (Sicherheitsstandard).

import React from 'react';
import { Link } from 'react-router-dom';
import { ErrorBanner } from '../../components/shared';
import { useForgotPasswordForm } from '../../hooks/auth/useForgotPasswordForm';

export const ForgotPasswordPage: React.FC = () => {
  const {
    email,
    emailError,
    submitError,
    isLoading,
    isSuccess,
    handleChange,
    handleBlur,
    handleSubmit,
  } = useForgotPasswordForm();

  if (isSuccess) {
    return (
      <div className="page page--auth">
        <h1 className="page-title">E-Mail gesendet</h1>
        <div className="card">
          <p>
            Falls diese E-Mail-Adresse bei uns registriert ist, haben wir Ihnen einen Reset-Link
            zugesendet. Bitte prüfen Sie Ihren Posteingang.
          </p>
          <p className="auth-links">
            <Link to="/login">Zurück zum Login</Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="page page--auth">
      <h1 className="page-title">Passwort vergessen</h1>
      <p className="page-description">
        Wir schicken Ihnen einen Link zum Zurücksetzen, falls es zu dieser Adresse ein Konto gibt.
      </p>

      <div className="card">
        <form className="form" onSubmit={handleSubmit} noValidate>
          <div className="form-row">
            <label className="form-label" htmlFor="email">
              E-Mail-Adresse
            </label>
            <input
              id="email"
              name="email"
              type="email"
              className={`form-input${emailError ? ' form-input--error' : ''}`}
              value={email}
              onChange={handleChange}
              onBlur={handleBlur}
              autoComplete="email"
              required
            />
            {emailError && <p className="form-error-message">{emailError}</p>}
          </div>

          <button
            type="submit"
            className="primary-button form-submit-button"
            disabled={isLoading}
          >
            {isLoading ? 'Wird gesendet…' : 'Reset-Link anfordern'}
          </button>

          <ErrorBanner message={submitError} />

          <p className="auth-links">
            <Link to="/login">Zurück zum Login</Link>
          </p>
        </form>
      </div>
    </div>
  );
};
