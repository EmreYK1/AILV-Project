import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { GuestRoute } from '../../components/routing';
import { AuthProvider } from '../../context/AuthContext';
import { ResetPasswordPage } from '../../pages/auth/ResetPasswordPage';
import { resetPassword } from '../../services/authApi';

vi.mock('../../services/authApi');

describe('ResetPasswordPage', () => {
  it('führt auch angemeldete Nutzer nach dem Zurücksetzen zum Login', async () => {
    const payload = btoa(JSON.stringify({ exp: Date.now() / 1000 + 3600 }));
    localStorage.setItem('authToken', `header.${payload}.signature`);
    vi.mocked(resetPassword).mockResolvedValue(undefined);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/reset-password?token=abc']}>
          <Routes>
            <Route path="/" element={<p>Startseite</p>} />
            <Route path="/login" element={<GuestRoute><p>Login-Seite</p></GuestRoute>} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );
    fireEvent.change(screen.getByLabelText('Neues Passwort'), { target: { value: 'Neues-Passwort1' } });
    fireEvent.change(screen.getByLabelText('Neues Passwort bestätigen'), { target: { value: 'Neues-Passwort1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Passwort speichern' }));

    expect(await screen.findByText('Login-Seite')).toBeInTheDocument();
    expect(localStorage.getItem('authToken')).toBeNull();
  });
});
