import type { ForgotPasswordFormValues, ForgotPasswordValidationErrors } from '../types/auth';
import { isEmailFormatValid } from './emailFormat';

export function validateForgotPasswordForm(
  values: ForgotPasswordFormValues
): ForgotPasswordValidationErrors {
  const errors: ForgotPasswordValidationErrors = {};

  if (!values.email.trim()) {
    errors.email = 'Bitte geben Sie Ihre E-Mail-Adresse ein.';
  } else if (!isEmailFormatValid(values.email)) {
    errors.email = 'Bitte geben Sie eine gültige E-Mail-Adresse ein.';
  }

  return errors;
}
