import type { ChangeEmailFormValues, ChangeEmailValidationErrors } from '../types/auth';
import { isEmailFormatValid } from './emailFormat';

export function validateChangeEmailForm(values: ChangeEmailFormValues): ChangeEmailValidationErrors {
  const errors: ChangeEmailValidationErrors = {};

  if (!values.email.trim()) {
    errors.email = 'Bitte geben Sie Ihre E-Mail-Adresse ein.';
  } else if (!isEmailFormatValid(values.email)) {
    errors.email = 'Bitte geben Sie eine gültige E-Mail-Adresse ein.';
  }

  if (!values.currentPassword) {
    errors.currentPassword = 'Bitte geben Sie Ihr aktuelles Passwort ein.';
  }

  return errors;
}
