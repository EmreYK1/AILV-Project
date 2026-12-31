// Passwort vergessen. Verrät nicht, ob es zu der Adresse ein Konto gibt.

import React from 'react';
import { Link } from 'react-router-dom';
import { AuthField, AuthForm } from '../../components/auth';
import { useForgotPasswordForm } from '../../hooks/auth/useForgotPasswordForm';

export const ForgotPasswordPage: React.FC = () => {
  const { formValues, errors, submitError, isLoading, isSuccess, handleInputChange, handleBlur, handleSubmit } =
    useForgotPasswordForm();

  if (isSuccess) {
    return (
      <div className="page page--auth">
        <h1 className="page-title">Posteingang prüfen</h1>
        <div className="card form" role="status">
          <p>
            Wenn es zu dieser Adresse ein Konto gibt, erhalten Sie in Kürze eine E-Mail mit einem
            Link. Er gilt 15 Minuten.
          </p>
          <p>Nichts angekommen? Sehen Sie bitte auch im Spam-Ordner nach.</p>
          <p className="auth-links">
            <Link to="/login">Zurück zur Anmeldung</Link>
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

      <AuthForm
        onSubmit={handleSubmit}
        submitLabel="Link anfordern"
        loadingLabel="Wird gesendet…"
        isLoading={isLoading}
        submitError={submitError}
        links={<Link to="/login">Zurück zur Anmeldung</Link>}
      >
        <AuthField
          name="email"
          label="E-Mail-Adresse"
          type="email"
          value={formValues.email}
          onChange={handleInputChange}
          onBlur={handleBlur}
          autoComplete="email"
          error={errors.email}
          autoFocus
        />
      </AuthForm>
    </div>
  );
};
