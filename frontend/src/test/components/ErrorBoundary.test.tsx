import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { AuthProvider } from '../../context/AuthContext';

vi.mock('../../pages/core/HomePage', () => ({
  HomePage: () => {
    throw new Error('Seite defekt');
  },
}));

function renderApp(path: string): void {
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('Fehleransicht und unbekannte Adressen', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('zeigt bei einem Fehler die Fehleransicht und funktioniert nach dem Seitenwechsel wieder', () => {
    renderApp('/');

    expect(screen.getByRole('heading', { name: 'Etwas ist schiefgelaufen' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Seite neu laden' })).toBeInTheDocument();
    expect(console.error).toHaveBeenCalledWith(
      'Fehler beim Anzeigen der Seite:', expect.any(Error), expect.any(String),
    );

    fireEvent.click(screen.getByRole('link', { name: 'Anmelden' }));

    expect(screen.queryByText('Etwas ist schiefgelaufen')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Benutzername/)).toBeInTheDocument();
  });

  it('zeigt für unbekannte Adressen eine Hinweisseite mit Link zur Startseite', () => {
    renderApp('/gibt-es-nicht');

    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeInTheDocument();
    const page = within(screen.getByRole('main'));
    expect(page.getByRole('link', { name: 'Zur Startseite' })).toHaveAttribute('href', '/');
  });
});
