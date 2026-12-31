// src/services/authApi.ts
// API-Calls für Registrierung und Anmeldung, damit die UI schlank bleibt.

import type { CurrentUser, LoginResponse } from '../types/auth';
import { apiCall, API_BASE_URL } from './apiClient';

// Registriert einen neuen Benutzer im System.
export async function registerUser(
  username: string,
  email: string,
  password: string
): Promise<void> {
  await apiCall(
    `${API_BASE_URL}/api/auth/register`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username,
        email,
        password,
      }),
    }
  );
}

// Meldet einen Benutzer an und gibt den Auth-Token zurück.
export async function loginUser(
  username: string,
  password: string
): Promise<LoginResponse> {
  return await apiCall<LoginResponse>(
    `${API_BASE_URL}/api/auth/login`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username,
        password,
      }),
      token: null, // vor dem Login keinen alten Token aus dem Speicher anhängen
    }
  );
}

// Sendet einen Link zum Zurücksetzen des Passworts an die E-Mail-Adresse.
export async function forgotPassword(email: string): Promise<void> {
  await apiCall(`${API_BASE_URL}/api/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
    token: null,
  });
}

// Setzt das Passwort mit einem gültigen Token zurück.
export async function resetPassword(token: string, newPassword: string): Promise<void> {
  await apiCall(`${API_BASE_URL}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, new_password: newPassword }),
    token: null,
  });
}

// Ändert das Passwort eines angemeldeten Benutzers.
export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  await apiCall(`${API_BASE_URL}/api/auth/password`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
    }),
  });
}

// Ersetzt eine noch nicht bestätigte E-Mail-Adresse.
export async function changeEmail(email: string, currentPassword: string): Promise<void> {
  await apiCall(`${API_BASE_URL}/api/auth/email`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, current_password: currentPassword }),
  });
}

export async function resendVerificationEmail(): Promise<void> {
  await apiCall(`${API_BASE_URL}/api/auth/verification-email`, { method: 'POST' });
}

export async function verifyEmail(token: string): Promise<void> {
  await apiCall(`${API_BASE_URL}/api/auth/verify-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
    token: null,
  });
}

export async function refreshSession(): Promise<LoginResponse> {
  return await apiCall<LoginResponse>(`${API_BASE_URL}/api/auth/refresh`, { method: 'POST' });
}

export async function getCurrentUser(): Promise<CurrentUser> {
  return await apiCall<CurrentUser>(`${API_BASE_URL}/api/auth/me`, { method: 'GET' });
}
