import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { SlidesDeckDetailPage } from '../../pages/slides/SlidesDeckDetailPage';
import * as slidesApi from '../../services/slidesApi';
import { NetworkError } from '../../error-handling/AppErrors';

vi.mock('../../services/slidesApi', () => ({
  getDeck: vi.fn(),
  updateDeck: vi.fn(),
  deleteDeck: vi.fn(),
  setDeckCourses: vi.fn(),
}));
vi.mock('../../services/coursesApi', () => ({ listCourses: vi.fn().mockResolvedValue([]) }));

const deck = {
  id: 'deck-1',
  request_id: 'req-1',
  name: 'Grundlagen',
  created_at: null,
  course_ids: [],
  slides: [{
    id: 'slide-1', position: 1, slide_type: 'content', title: 'Alt', bullets: ['Punkt'],
    body_text: null, examples: [], created_at: null,
  }],
};

describe('SlidesDeckDetailPage – Fehler beim Speichern und Löschen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(slidesApi.getDeck).mockResolvedValue(deck);
    const router = createMemoryRouter(
      [{ path: '/slides/archive/:deckId', element: <SlidesDeckDetailPage /> }],
      { initialEntries: ['/slides/archive/deck-1'] },
    );
    render(<RouterProvider router={router} />);
  });

  it('bleibt nach einem Speicherfehler im Bearbeitungsmodus und speichert beim zweiten Versuch', async () => {
    vi.mocked(slidesApi.updateDeck)
      .mockRejectedValueOnce(new NetworkError('Backend nicht erreichbar.'))
      .mockResolvedValueOnce({ ...deck, slides: [{ ...deck.slides[0], title: 'Neu' }] });
    fireEvent.click(await screen.findByRole('button', { name: 'Folien bearbeiten' }));
    fireEvent.change(screen.getByDisplayValue('Alt'), { target: { value: 'Neu' } });

    fireEvent.click(screen.getByRole('button', { name: 'Änderungen speichern' }));

    const modal = screen.getByRole('dialog', { name: 'Grundlagen' });
    expect(await within(modal).findByRole('alert')).toHaveTextContent('Backend nicht erreichbar.');
    expect(screen.getByDisplayValue('Neu')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Änderungen speichern' }));

    expect(await screen.findByRole('heading', { name: 'Neu' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('zeigt einen Fehler beim Löschen im Modal', async () => {
    vi.mocked(slidesApi.deleteDeck).mockRejectedValue(new NetworkError('Backend nicht erreichbar.'));
    fireEvent.click(await screen.findByRole('button', { name: 'Löschen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Endgültig löschen' }));

    const modal = screen.getByRole('dialog', { name: 'Grundlagen' });
    await waitFor(() => expect(within(modal).getByRole('alert')).toHaveTextContent('Backend nicht erreichbar.'));
  });
});
