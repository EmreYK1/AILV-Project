import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HomePage } from '../../pages/core/HomePage';
import { listCourses } from '../../services/coursesApi';
import { getArchiveTopics } from '../../services/questionsApi';
import { listDecks } from '../../services/slidesApi';

const auth = vi.hoisted(() => ({ isAuthenticated: true }));

vi.mock('../../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../services/coursesApi', () => ({ listCourses: vi.fn() }));
vi.mock('../../services/questionsApi', () => ({ getArchiveTopics: vi.fn() }));
vi.mock('../../services/slidesApi', () => ({ listDecks: vi.fn() }));

function createTopic(id: string, finalizedAt: string) {
  return {
    request_id: id,
    topic: `Thema ${id}`,
    language: 'de',
    question_count: 1,
    types: ['MCQ'],
    created_at: finalizedAt,
    finalized_at: finalizedAt,
  };
}

function createDeck(id: string, createdAt: string) {
  return { id, request_id: null, name: `Deck ${id}`, created_at: createdAt, slide_count: 5, course_ids: ['lv-1'] };
}

function renderPage() {
  render(<MemoryRouter><HomePage /></MemoryRouter>);
}

describe('HomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.isAuthenticated = true;
    vi.mocked(getArchiveTopics).mockResolvedValue({ topics: [] });
    vi.mocked(listDecks).mockResolvedValue({ decks: [] });
    vi.mocked(listCourses).mockResolvedValue([]);
  });

  it('zeigt Gästen das Beispiel und lädt keine Nutzerdaten', () => {
    auth.isAuthenticated = false;
    renderPage();

    expect(screen.getByRole('figure', { name: /Beispiel/ })).toBeInTheDocument();
    expect(getArchiveTopics).not.toHaveBeenCalled();
    expect(listDecks).not.toHaveBeenCalled();
    expect(listCourses).not.toHaveBeenCalled();
  });

  it('mischt Fragen und Folien nach Datum und zeigt höchstens fünf Einträge', async () => {
    vi.mocked(getArchiveTopics).mockResolvedValue({
      topics: [createTopic('1', '2026-01-06T10:00:00Z'), createTopic('2', '2026-01-04T10:00:00Z'), createTopic('3', '2026-01-01T10:00:00Z')],
    });
    vi.mocked(listDecks).mockResolvedValue({
      decks: [createDeck('1', '2026-01-05T10:00:00Z'), createDeck('2', '2026-01-03T10:00:00Z'), createDeck('3', '2026-01-02T10:00:00Z')],
    });
    renderPage();

    const recent = await screen.findByRole('region', { name: 'Zuletzt gespeichert' });
    const links = within(recent).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/archive?collection=1',
      '/slides/archive/1',
      '/archive?collection=2',
      '/slides/archive/2',
      '/slides/archive/3',
    ]);
    expect(links[0]).toHaveTextContent('1 Frage');
    expect(links[1]).toHaveTextContent('5 Folien');
  });

  it('verlinkt Lehrveranstaltungen ins gefilterte Archiv', async () => {
    vi.mocked(listCourses).mockResolvedValue([
      { id: 'lv-1', name: 'Datenbanken', created_at: '2026-01-01T10:00:00Z', question_count: 6 },
    ]);
    renderPage();

    const link = await screen.findByRole('link', { name: /Datenbanken/ });
    expect(link).toHaveAttribute('href', '/archive?course=lv-1');
    expect(link).toHaveTextContent('6 Fragen');
  });

  it('erklärt neuen Nutzern die leeren Bereiche', async () => {
    renderPage();

    expect(await screen.findByText(/sobald Sie den ersten Entwurf speichern/)).toBeInTheDocument();
    expect(screen.getByText(/Legen Sie Lehrveranstaltungen an/)).toBeInTheDocument();
  });

  it('lässt die Generatoren erreichbar, wenn die Übersicht nicht lädt', async () => {
    vi.mocked(listDecks).mockRejectedValue(new Error('kaputt'));
    renderPage();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Fragen generieren/ })).toHaveAttribute('href', '/generate');
    expect(screen.queryByText(/sobald Sie den ersten Entwurf speichern/)).not.toBeInTheDocument();
  });
});
