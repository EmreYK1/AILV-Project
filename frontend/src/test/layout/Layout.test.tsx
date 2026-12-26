import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Layout } from '../../layout/Layout';

const auth = vi.hoisted(() => ({ isAuthenticated: true, logout: vi.fn() }));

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

  it('zeigt Gästen nur Login und Registrieren', () => {
    auth.isAuthenticated = false;
    renderLayout('/');

    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' });
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Login', 'Registrieren']);
    expect(screen.queryByRole('button', { name: 'Menü' })).not.toBeInTheDocument();
  });
});
