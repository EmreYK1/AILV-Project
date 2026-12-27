import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import indexHtml from '../../../index.html?raw';
import { Layout } from '../../layout/Layout';

const auth = vi.hoisted(() => ({ isAuthenticated: false, token: null, logout: vi.fn() }));

vi.mock('../../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../context/JobContext', () => ({ useJobContext: () => ({ activeJob: null }) }));

const root = document.documentElement;

function loadPage(systemPrefersDark: boolean) {
  vi.stubGlobal('matchMedia', () => ({ matches: systemPrefersDark }));
  const page = new DOMParser().parseFromString(indexHtml, 'text/html');
  window.eval(page.querySelector('head script')?.textContent ?? '');
  return render(<MemoryRouter><Layout><p>Inhalt</p></Layout></MemoryRouter>);
}

describe('Helles und dunkles Design', () => {
  beforeEach(() => {
    auth.isAuthenticated = false;
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete root.dataset.theme;
  });

  it.each([[true, 'dark'], [false, 'light']])(
    'folgt ohne eigene Auswahl dem System (dunkel: %s)',
    (systemPrefersDark, expected) => {
      loadPage(systemPrefersDark);

      expect(root.dataset.theme).toBe(expected);
    }
  );

  it('behält die eigene Auswahl nach dem Neuladen, auch gegen das System', () => {
    const { unmount } = loadPage(true);
    fireEvent.click(screen.getByRole('button', { name: 'Helles Design' }));
    expect(root.dataset.theme).toBe('light');
    unmount();
    delete root.dataset.theme;

    loadPage(true);

    expect(root.dataset.theme).toBe('light');
    expect(screen.getByRole('button', { name: 'Dunkles Design' })).toBeInTheDocument();
  });

  it('lässt sich angemeldet im Benutzermenü umschalten', () => {
    auth.isAuthenticated = true;
    loadPage(false);
    expect(screen.queryByRole('button', { name: 'Dunkles Design' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Konto' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dunkles Design' }));

    expect(root.dataset.theme).toBe('dark');
  });
});
