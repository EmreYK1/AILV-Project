// Korrigiert eine noch nicht bestätigte E-Mail-Adresse.

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthField, AuthForm } from '../../components/auth';
import { useChangeEmailForm } from '../../hooks/auth/useChangeEmailForm';

export const ChangeEmailPage: React.FC = () => {
  const navigate = useNavigate();
  const { formValues, errors, submitError, isLoading, handleInputChange, handleBlur, handleSubmit } =
    useChangeEmailForm({ onSuccess: () => navigate('/') });

  return (
    <div className="page page--auth">
      <h1 className="page-title">E-Mail-Adresse ändern</h1>
      <p className="page-description">
        Wir schicken Ihnen danach einen Link, mit dem Sie die neue Adresse bestätigen.
      </p>

      <AuthForm
        onSubmit={handleSubmit}
        submitLabel="Adresse speichern"
        loadingLabel="Wird gespeichert…"
        isLoading={isLoading}
        submitError={submitError}
      >
        <AuthField
          name="email"
          label="Neue E-Mail-Adresse"
          type="email"
          value={formValues.email}
          onChange={handleInputChange}
          onBlur={handleBlur}
          autoComplete="email"
          error={errors.email}
          autoFocus
        />
        <AuthField
          name="currentPassword"
          label="Aktuelles Passwort"
          type="password"
          value={formValues.currentPassword}
          onChange={handleInputChange}
          onBlur={handleBlur}
          autoComplete="current-password"
          error={errors.currentPassword}
        />
      </AuthForm>
    </div>
  );
};
