import { ERROR_CODE_MESSAGES } from '../error-handling/errorCodes';
import type { RegisterFormValues, RegisterValidationErrors } from '../types/auth';

export const REGISTER_PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_BYTES = 72;
const USERNAME_MAX_LENGTH = 100;

export function isPasswordTooLong(password: string): boolean {
  return new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES;
}

function isEmailFormatValid(email: string): boolean {
  const trimmedEmail = email.trim();
  const atIndex = trimmedEmail.indexOf('@');
  const lastDotIndex = trimmedEmail.lastIndexOf('.');

  return atIndex > 0 && lastDotIndex > atIndex + 1 && lastDotIndex < trimmedEmail.length - 1;
}

export function validateRegisterForm(
  values: RegisterFormValues
): RegisterValidationErrors {
  const errors: RegisterValidationErrors = {};

  if (!values.username.trim()) {
    errors.username = 'Bitte geben Sie einen Benutzernamen ein.';
  } else if (values.username.length > USERNAME_MAX_LENGTH) {
    errors.username = `Der Benutzername darf höchstens ${USERNAME_MAX_LENGTH} Zeichen lang sein.`;
  }

  if (!values.email.trim()) {
    errors.email = 'Bitte geben Sie eine E-Mail-Adresse ein.';
  } else if (!isEmailFormatValid(values.email)) {
    errors.email = 'Bitte geben Sie eine gültige E-Mail-Adresse ein.';
  }

  if (!values.password) {
    errors.password = 'Bitte geben Sie ein Passwort ein.';
  } else if (values.password.length < REGISTER_PASSWORD_MIN_LENGTH) {
    errors.password = `Das Passwort muss mindestens ${REGISTER_PASSWORD_MIN_LENGTH} Zeichen lang sein.`;
  } else if (isPasswordTooLong(values.password)) {
    errors.password = ERROR_CODE_MESSAGES.auth_password_too_long;
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Bitte bestätigen Sie Ihr Passwort.';
  } else if (values.password !== values.confirmPassword) {
    errors.confirmPassword = 'Die Passwörter stimmen nicht überein.';
  }

  return errors;
}
