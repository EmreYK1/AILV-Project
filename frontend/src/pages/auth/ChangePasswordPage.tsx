// Passwort ändern (angemeldet). Danach ist eine neue Anmeldung nötig.

import React from 'react';
import { AuthField, AuthForm } from '../../components/auth';
import { useChangePasswordForm } from '../../hooks/auth/useChangePasswordForm';

export const ChangePasswordPage: React.FC = () => {
  const { formValues, errors, submitError, isLoading, handleInputChange, handleBlur, handleSubmit } =
    useChangePasswordForm();

  return (
    <div className="page page--auth">
      <h1 className="page-title">Passwort ändern</h1>
      <p className="page-description">
        Danach werden Sie abgemeldet und melden sich mit dem neuen Passwort wieder an.
      </p>

      <AuthForm
        onSubmit={handleSubmit}
        submitLabel="Passwort ändern"
        loadingLabel="Passwort wird geändert…"
        isLoading={isLoading}
        submitError={submitError}
      >
        <AuthField
          name="currentPassword"
          label="Aktuelles Passwort"
          type="password"
          value={formValues.currentPassword}
          onChange={handleInputChange}
          onBlur={handleBlur}
          autoComplete="current-password"
          error={errors.currentPassword}
          autoFocus
        />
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
