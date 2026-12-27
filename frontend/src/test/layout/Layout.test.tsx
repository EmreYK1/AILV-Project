import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Layout } from '../../layout/Layout';

const auth = vi.hoisted(() => ({ isAuthenticated: true, token: 'token' as string | null, logout: vi.fn() }));
const getCurrentUser = vi.hoisted(() => vi.fn());

vi.mock('../../services/authApi', () => ({ getCurrentUser }));

vi.mock('../../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../context/JobContext', () => ({ useJobContext: () => ({ activeJob: null }) }));

function renderLayout(path = '/archive') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Layout><p>Inhalt</p></Layout>
    </MemoryRouter>
  );
}

describe('Layout', () => {
  beforeEach(() => {
    auth.isAuthenticated = true;
    auth.token = 'token';
    getCurrentUser.mockReset().mockResolvedValue({ id: 'u1', username: 'maria', email: 'maria@example.com', email_verified: true });
    auth.logout.mockClear();
  });

  it('kennzeichnet die aktuelle Seite in Navigation und Fenstertitel', () => {
    renderLayout('/slides/archive/deck-1');

    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Folien-Archiv');
    expect(document.title).toBe('Folien-Archiv – AI-LV Assistant');
  });

  it('schließt das Menü mit Escape und nach einem Seitenwechsel', () => {
    renderLayout();
    const menuButton = screen.getByRole('button', { name: 'Menü' });

    fireEvent.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(menuButton);
    fireEvent.click(screen.getByRole('link', { name: 'Evaluierung' }));
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
  });

  it('meldet erst nach der Rückfrage ab', () => {
    renderLayout();

    fireEvent.click(screen.getByRole('button', { name: 'Abmelden' }));
    expect(auth.logout).not.toHaveBeenCalled();

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Abmelden' }));
    expect(auth.logout).toHaveBeenCalledOnce();
  });

  it('zeigt, wer angemeldet ist', async () => {
    renderLayout();

    expect(await screen.findByRole('button', { name: 'Angemeldet als maria' })).toBeInTheDocument();
  });

  it('zeigt „Passwort ändern“ erst nach einem Klick auf den Benutzer', async () => {
    renderLayout();
    const userButton = await screen.findByRole('button', { name: 'Angemeldet als maria' });
    expect(screen.queryByRole('link', { name: 'Passwort ändern' })).not.toBeInTheDocument();

    fireEvent.click(userButton);
    fireEvent.click(screen.getByRole('link', { name: 'Passwort ändern' }));

    expect(document.title).toBe('Passwort ändern – AI-LV Assistant');
    expect(userButton).toHaveAttribute('aria-expanded', 'false');
  });

  it('lässt das Passwort auch ändern, wenn der Name nicht geladen werden kann', async () => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});
    getCurrentUser.mockRejectedValue(new Error('offline'));
    renderLayout();

    fireEvent.click(screen.getByRole('button', { name: 'Konto' }));

    expect(await screen.findByRole('link', { name: 'Passwort ändern' })).toBeInTheDocument();
  });

  it('zeigt Gästen nur Anmelden und Registrieren', () => {
    auth.isAuthenticated = false;
    auth.token = null;
    renderLayout('/');

    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' });
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Anmelden', 'Registrieren']);
    expect(screen.queryByRole('button', { name: 'Menü' })).not.toBeInTheDocument();
    expect(getCurrentUser).not.toHaveBeenCalled();
  });
});
