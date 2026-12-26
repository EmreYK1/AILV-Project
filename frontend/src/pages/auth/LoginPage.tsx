// src/pages/LoginPage.tsx
// Login-Seite. Nach erfolgreichem Login: navigate. Optional: Ziel aus location.state.from.

import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useLoginForm } from '../../hooks/auth/useLoginForm';
import { useLoginRedirect } from '../../hooks/auth/useLoginRedirect';
import { ErrorBanner } from '../../components/shared';
import { PasswordVisibilityToggle } from '../../components/auth';

export function LoginPage() {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const navigate = useNavigate();
  const { redirectPath, redirectLabel } = useLoginRedirect();

  const {
    formValues,
    errors,
    submitError,
    isLoading,
    handleInputChange,
    handleBlur,
    handleSubmit,
  } = useLoginForm({
    onSuccess: function () {
      navigate(redirectPath ?? '/');
    },
  });

  return (
    <div className="page page--auth">
      <h1 className="page-title">Login</h1>
      <p className="page-description">
        Melden Sie sich an, um Fragen und Folien zu erstellen.
      </p>

      {redirectLabel && (
        <div className="info-banner" role="status">
          <div className="info-banner-content">
            Bitte melden Sie sich erneut an, um <strong>{redirectLabel}</strong> zu öffnen.
          </div>
        </div>
      )}

      <div className="card">
        <form className="form" onSubmit={handleSubmit} noValidate autoComplete="on">
          <div className="form-row">
            <label className="form-label" htmlFor="username">
              Benutzername
            </label>
            <input
              id="username"
              name="username"
              type="text"
              className={`form-input${errors.username ? ' form-input--error' : ''}`}
              value={formValues.username}
              onChange={handleInputChange}
              onBlur={handleBlur}
              autoComplete="username"
              required
            />
            {errors.username && (
              <p className="form-error-message">{errors.username}</p>
            )}
          </div>

          <div className="form-row">
            <label className="form-label" htmlFor="password">
              Passwort
            </label>
            <div className="form-input-wrapper form-input-wrapper--password">
              <input
                id="password"
                name="password"
                type={isPasswordVisible ? 'text' : 'password'}
                className={`form-input${errors.password ? ' form-input--error' : ''}`}
                value={formValues.password}
                onChange={handleInputChange}
                onBlur={handleBlur}
                autoComplete="current-password"
                required
              />
              <PasswordVisibilityToggle
                isVisible={isPasswordVisible}
                onToggle={() => setIsPasswordVisible((prev) => !prev)}
              />
            </div>
            {errors.password && (
              <p className="form-error-message">{errors.password}</p>
            )}
          </div>

          <button
            type="submit"
            className="primary-button form-submit-button"
            disabled={isLoading}
          >
            {isLoading ? 'Login läuft …' : 'Einloggen'}
          </button>

          <ErrorBanner message={submitError} />

          <div className="auth-links">
            <Link to="/forgot-password">Passwort vergessen?</Link>
            <span>Noch kein Konto? <Link to="/register">Zur Registrierung</Link></span>
          </div>
        </form>
      </div>
    </div>
  );
}
