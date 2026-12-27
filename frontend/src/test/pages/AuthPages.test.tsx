import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { AuthProvider } from '../../context/AuthContext';
import { ApiError, NetworkError } from '../../error-handling/AppErrors';
import {
  changePassword,
  forgotPassword,
  getCurrentUser,
  loginUser,
  registerUser,
  resetPassword,
} from '../../services/authApi';
import { DataRouter } from '../DataRouter';

vi.mock('../../services/authApi');

const PASSWORD = 'Neues-Passwort1';

function createToken(): string {
  return `header.${btoa(JSON.stringify({ exp: Date.now() / 1000 + 3600 }))}.signature`;
}

function renderApp(path: string): void {
  render(
    <AuthProvider>
      <DataRouter initialPath={path}>
        <App />
      </DataRouter>
    </AuthProvider>
  );
}

function fill(values: Record<string, string>): void {
  for (const [label, value] of Object.entries(values)) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}

function submit(name: string): void {
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name }));
}

function fillRegistration(changes: Record<string, string> = {}): void {
  fill({
    Benutzername: 'emma',
    'E-Mail-Adresse': 'emma@example.com',
    Passwort: PASSWORD,
    'Passwort bestätigen': PASSWORD,
    ...changes,
  });
}

describe('Anmeldung und Konto', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    vi.mocked(getCurrentUser).mockResolvedValue({ id: '1', username: 'emma', email: 'emma@example.com' });
  });

  describe('Passwort ändern', () => {
    beforeEach(() => localStorage.setItem('authToken', createToken()));

    it('bestätigt die Änderung und führt nach der Anmeldung zur Startseite', async () => {
      vi.mocked(changePassword).mockResolvedValue(undefined);
      vi.mocked(loginUser).mockResolvedValue({ access_token: createToken(), token_type: 'bearer' });
      renderApp('/change-password');

      fill({
        'Aktuelles Passwort': 'Altes-Passwort1',
        'Neues Passwort': PASSWORD,
        'Neues Passwort bestätigen': PASSWORD,
      });
      submit('Passwort ändern');

      expect(await screen.findByText(/Ihr Passwort wurde geändert/)).toBeInTheDocument();
      expect(screen.queryByText(/zu öffnen/)).not.toBeInTheDocument();
      expect(localStorage.getItem('authToken')).toBeNull();

      fill({ Benutzername: 'emma', Passwort: PASSWORD });
      submit('Anmelden');

      await waitFor(() => expect(localStorage.getItem('authToken')).not.toBeNull());
      await waitFor(() => expect(screen.queryByLabelText('Benutzername')).not.toBeInTheDocument());
      expect(screen.queryByLabelText('Aktuelles Passwort')).not.toBeInTheDocument();
    });

    it('lehnt das bisherige Passwort als neues ab', () => {
      renderApp('/change-password');

      fill({
        'Aktuelles Passwort': PASSWORD,
        'Neues Passwort': PASSWORD,
        'Neues Passwort bestätigen': PASSWORD,
      });
      submit('Passwort ändern');

      expect(screen.getByText(/muss sich vom aktuellen unterscheiden/)).toBeInTheDocument();
      expect(changePassword).not.toHaveBeenCalled();
    });

    it('zeigt nach dem Abmelden keinen Hinweis auf die verlassene Seite', async () => {
      renderApp('/change-password');

      fireEvent.click(screen.getByRole('button', { name: 'Abmelden' }));
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Abmelden' }));

      expect(await screen.findByLabelText('Benutzername')).toBeInTheDocument();
      expect(screen.queryByText(/zu öffnen/)).not.toBeInTheDocument();
    });
  });

  describe('Anmelden', () => {
    it('nennt Gästen die Seite, die sie öffnen wollten', async () => {
      renderApp('/archive');

      expect(await screen.findByText('das Fragenarchiv')).toBeInTheDocument();
    });

    it('meldet leere Felder erst beim Absenden, damit Links darunter nicht wegrutschen', () => {
      renderApp('/login');
      const username = screen.getByLabelText('Benutzername');
      expect(username).toHaveFocus();

      fireEvent.blur(username);
      expect(screen.queryByText(/Bitte geben Sie/)).not.toBeInTheDocument();

      submit('Anmelden');
      expect(username).toHaveAccessibleDescription('Bitte geben Sie Ihren Benutzernamen ein.');
      expect(username).toBeInvalid();
    });

    it('springt nach dem Absenden zum ersten falschen Feld', async () => {
      renderApp('/login');

      fill({ Benutzername: 'emma' });
      submit('Anmelden');

      await waitFor(() => expect(screen.getByLabelText('Passwort')).toHaveFocus());
    });
  });

  describe('Prüfung während der Eingabe', () => {
    const TOO_SHORT = /mindestens 8 Zeichen lang/;

    it('meldet einen Fehler erst nach dem Verlassen des Feldes und entfernt ihn beim Korrigieren', () => {
      renderApp('/register');
      const email = screen.getByLabelText('E-Mail-Adresse');

      fill({ 'E-Mail-Adresse': 'max@' });
      expect(email).toHaveAttribute('aria-invalid', 'false');

      fireEvent.blur(email);
      expect(email).toHaveAccessibleDescription('Bitte geben Sie eine gültige E-Mail-Adresse ein.');

      fill({ 'E-Mail-Adresse': 'max@fh.at' });
      expect(email).toHaveAttribute('aria-invalid', 'false');
    });

    it('unterbricht nicht, wenn ein gültiges Feld neu eingegeben wird', () => {
      renderApp('/register');
      const password = screen.getByLabelText('Passwort');

      fill({ Passwort: PASSWORD });
      fireEvent.blur(password);
      fill({ Passwort: 'Neu' });
      expect(screen.queryByText(TOO_SHORT)).not.toBeInTheDocument();

      fireEvent.blur(password);
      expect(screen.getByText(TOO_SHORT)).toBeInTheDocument();
    });

    it('prüft das Passwort auch, wenn man mit Tab zum Anzeigen-Knopf weitergeht', () => {
      renderApp('/register');
      const password = screen.getByLabelText('Passwort');

      fill({ Passwort: 'kurz' });
      fireEvent.blur(password, {
        relatedTarget: screen.getByRole('button', { name: 'Eingabe anzeigen: Passwort' }),
      });

      expect(screen.getByText(TOO_SHORT)).toBeInTheDocument();
    });

    it('lässt den Cursor beim Klick auf den Anzeigen-Knopf im Feld', () => {
      renderApp('/register');

      const isFocusMoved = fireEvent.mouseDown(
        screen.getByRole('button', { name: 'Eingabe anzeigen: Passwort' })
      );

      expect(isFocusMoved).toBe(false);
    });

    it('prüft die Bestätigung erneut, wenn sich das Passwort danach ändert', () => {
      renderApp('/register');

      fill({ Passwort: PASSWORD, 'Passwort bestätigen': PASSWORD });
      fireEvent.blur(screen.getByLabelText('Passwort bestätigen'));
      fill({ Passwort: 'Anderes-Passwort1' });
      fireEvent.blur(screen.getByLabelText('Passwort'));

      expect(screen.getByText('Die Passwörter stimmen nicht überein.')).toBeInTheDocument();
    });

    it.each([
      ['einen Link', () => screen.getByRole('link', { name: 'Zur Anmeldung' })],
      ['den Knopf zum Absenden', () => screen.getByRole('button', { name: 'Konto erstellen' })],
    ])('verschiebt nichts beim Klick auf %s', (_name, getTarget) => {
      renderApp('/register');
      const email = screen.getByLabelText('E-Mail-Adresse');

      fill({ 'E-Mail-Adresse': 'max@' });
      fireEvent.blur(email, { relatedTarget: getTarget() });

      expect(email).toHaveAttribute('aria-invalid', 'false');
    });
  });

  describe('Registrieren', () => {
    it('meldet direkt an und öffnet die Startseite', async () => {
      const token = createToken();
      vi.mocked(registerUser).mockResolvedValue(undefined);
      vi.mocked(loginUser).mockResolvedValue({ access_token: token, token_type: 'bearer' });
      renderApp('/register');

      fillRegistration({ Benutzername: ' emma ' });
      submit('Konto erstellen');

      expect(await screen.findByRole('button', { name: 'Abmelden' })).toBeInTheDocument();
      expect(screen.queryByLabelText('Benutzername')).not.toBeInTheDocument();
      expect(loginUser).toHaveBeenCalledWith('emma', PASSWORD);
      expect(localStorage.getItem('authToken')).toBe(token);
    });

    it('meldet nicht an, wenn die Registrierung scheitert', async () => {
      vi.mocked(registerUser).mockRejectedValue(new ApiError('x', 409, 'auth_username_exists'));
      renderApp('/register');

      fillRegistration();
      submit('Konto erstellen');

      expect(await screen.findByRole('alert')).toHaveTextContent('bereits vergeben');
      expect(loginUser).not.toHaveBeenCalled();
    });

    it('führt zur Anmeldeseite, wenn nur die automatische Anmeldung scheitert', async () => {
      vi.mocked(registerUser).mockResolvedValue(undefined);
      vi.mocked(loginUser).mockRejectedValue(new NetworkError('Backend nicht erreichbar.'));
      renderApp('/register');

      fillRegistration();
      submit('Konto erstellen');

      expect(await screen.findByText(/Ihr Konto wurde erstellt/)).toBeInTheDocument();
      expect(screen.getByLabelText('Benutzername')).toHaveValue('emma');
      expect(screen.getByLabelText('Passwort')).toHaveFocus();
    });

    it.each([
      ['max muster@fh.at'],
      ['max@@fh.at'],
      ['max@fh'],
    ])('meldet die ungültige Adresse %s am Feld', (email) => {
      renderApp('/register');

      fillRegistration({ 'E-Mail-Adresse': email });
      submit('Konto erstellen');

      expect(screen.getByLabelText('E-Mail-Adresse')).toHaveAccessibleDescription(
        'Bitte geben Sie eine gültige E-Mail-Adresse ein.'
      );
      expect(registerUser).not.toHaveBeenCalled();
    });

    it('nennt die E-Mail-Adresse, wenn erst der Server sie ablehnt', async () => {
      vi.mocked(registerUser).mockRejectedValue(
        new ApiError('body.email: value is not a valid email address', 422, 'validation_error')
      );
      renderApp('/register');

      fillRegistration();
      submit('Konto erstellen');

      expect(await screen.findByRole('alert')).toHaveTextContent('gültige E-Mail-Adresse');
    });

    it('lehnt eine E-Mail-Adresse als Benutzernamen ab', () => {
      renderApp('/register');

      fillRegistration({ Benutzername: 'emma@example.com' });
      submit('Konto erstellen');

      expect(screen.getByLabelText('Benutzername')).toHaveAccessibleDescription(/darf kein @ enthalten/);
      expect(registerUser).not.toHaveBeenCalled();
    });
  });

  describe('Passwort vergessen', () => {
    it('nennt nach dem Absenden Gültigkeit und Spam-Ordner', async () => {
      vi.mocked(forgotPassword).mockResolvedValue(undefined);
      renderApp('/forgot-password');

      fill({ 'E-Mail-Adresse': ' emma@example.com ' });
      submit('Link anfordern');

      expect(await screen.findByText(/15 Minuten/)).toBeInTheDocument();
      expect(screen.getByText(/Spam-Ordner/)).toBeInTheDocument();
      expect(forgotPassword).toHaveBeenCalledWith('emma@example.com');
    });

    it.each([
      ['Netzwerkfehler', new NetworkError('Backend nicht erreichbar.'), 'nicht erreichbar'],
      ['Serverfehler', new ApiError('Server error', 500), 'Serverfehler'],
      ['zu vielen Versuchen', new ApiError('Too many attempts', 429, 'auth_rate_limited'), 'Zu viele Versuche'],
    ])('behauptet bei %s nicht, dass eine E-Mail kommt', async (_name, error, message) => {
      vi.mocked(forgotPassword).mockRejectedValue(error);
      renderApp('/forgot-password');

      fill({ 'E-Mail-Adresse': 'emma@example.com' });
      submit('Link anfordern');

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(screen.getByLabelText('E-Mail-Adresse')).toBeInTheDocument();
    });
  });

  describe('Passwort zurücksetzen', () => {
    it('bestätigt das neue Passwort auf der Anmeldeseite', async () => {
      vi.mocked(resetPassword).mockResolvedValue(undefined);
      renderApp('/reset-password?token=abc');

      fill({ 'Neues Passwort': PASSWORD, 'Neues Passwort bestätigen': PASSWORD });
      submit('Passwort speichern');

      expect(await screen.findByText(/Ihr Passwort wurde geändert/)).toBeInTheDocument();
    });

    it('bietet bei einem abgelaufenen Link einen neuen an', async () => {
      vi.mocked(resetPassword).mockRejectedValue(new ApiError('Reset token expired', 400));
      renderApp('/reset-password?token=abc');

      fill({ 'Neues Passwort': PASSWORD, 'Neues Passwort bestätigen': PASSWORD });
      submit('Passwort speichern');

      expect(await screen.findByRole('alert')).toHaveTextContent('abgelaufen');
      expect(screen.getByRole('link', { name: 'Neuen Link anfordern' })).toHaveAttribute('href', '/forgot-password');
    });
  });
});
