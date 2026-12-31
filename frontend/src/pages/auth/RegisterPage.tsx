// src/pages/RegisterPage.tsx
// Registrierungs-Seite. Nach der automatischen Anmeldung leitet GuestRoute zur Startseite weiter.

import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthField, AuthForm } from '../../components/auth';
import { useRegisterForm } from '../../hooks/auth/useRegisterForm';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { formValues, errors, submitError, isLoading, handleInputChange, handleBlur, handleSubmit } = useRegisterForm({
    onAutoLoginFailed: (username) => navigate('/login', {
      state: { notice: 'Ihr Konto wurde erstellt. Sie können sich jetzt anmelden.', username },
    }),
  });

  return (
    <div className="page page--auth">
      <h1 className="page-title">Registrieren</h1>
      <p className="page-description">
        Mit einem Konto erstellen und speichern Sie Fragen und Folien.
      </p>

      <AuthForm
        onSubmit={handleSubmit}
        submitLabel="Konto erstellen"
        loadingLabel="Konto wird erstellt…"
        isLoading={isLoading}
        submitError={submitError}
        links={<span>Schon ein Konto? <Link to="/login">Zur Anmeldung</Link></span>}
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
          autoFocus
        />
        <AuthField
          name="email"
          label="E-Mail-Adresse"
          type="email"
          value={formValues.email}
          onChange={handleInputChange}
          onBlur={handleBlur}
          autoComplete="email"
          error={errors.email}
        />
        <AuthField
          name="password"
          label="Passwort"
          type="password"
          value={formValues.password}
          onChange={handleInputChange}
          onBlur={handleBlur}
          autoComplete="new-password"
          error={errors.password}
          helper="Mindestens 8 Zeichen, am besten mit Ziffern und Sonderzeichen."
          showStrength
        />
        <AuthField
          name="confirmPassword"
          label="Passwort bestätigen"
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
