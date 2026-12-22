import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SlidesDeckDetailPage } from '../../pages/slides/SlidesDeckDetailPage';
import * as slidesHook from '../../hooks/slides/useDeckDetail';
import * as coursesApi from '../../services/coursesApi';

vi.mock('../../hooks/slides/useDeckDetail', () => ({ useDeckDetail: vi.fn() }));
vi.mock('../../services/coursesApi', () => ({ listCourses: vi.fn() }));

describe('SlidesDeckDetailPage – LV-Zuordnung', () => {
  const handleUpdateCourses = vi.fn();
  const deck = {
    id: 'deck-1', request_id: 'req-1', name: 'Grundlagen', created_at: null,
    course_ids: [], slides: [],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (coursesApi.listCourses as any).mockResolvedValue([
      { id: 'course-a', name: 'Algorithmen', created_at: '', question_count: 0 },
    ]);
    (slidesHook.useDeckDetail as any).mockReturnValue({
      deck, isLoading: false, error: null, isDeleteDialogOpen: false, isDeleting: false,
      isUpdating: false, updateSuccess: false, setIsDeleteDialogOpen: vi.fn(),
      handleDeleteConfirm: vi.fn(), handleUpdateDeck: vi.fn(), handleUpdateCourses,
      handleBack: vi.fn(),
    });
  });

  it('zeigt die Zuordnung und speichert eine geänderte Auswahl', async () => {
    render(<MemoryRouter initialEntries={['/slides/archive/deck-1']}><Routes>
      <Route path="/slides/archive/:deckId" element={<SlidesDeckDetailPage />} />
    </Routes></MemoryRouter>);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Allgemein')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'LV-Zuordnung ändern' }));
    fireEvent.click(await within(dialog).findByLabelText('Algorithmen'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));

    await waitFor(() => expect(handleUpdateCourses).toHaveBeenCalledWith(['course-a']));
  });

  it('behält den Freitext nach Abbrechen und erneutem Speichern', async () => {
    const handleUpdateDeck = vi.fn();
    const slide = {
      id: 'slide-1', position: 1, slide_type: 'content', title: 'Freitextfolie',
      bullets: [], body_text: 'Originaltext', examples: [], created_at: null,
    };
    (slidesHook.useDeckDetail as any).mockReturnValue({
      ...slidesHook.useDeckDetail('deck-1'),
      deck: { ...deck, slides: [slide] },
      handleUpdateDeck,
    });
    render(<MemoryRouter initialEntries={['/slides/archive/deck-1']}><Routes>
      <Route path="/slides/archive/:deckId" element={<SlidesDeckDetailPage />} />
    </Routes></MemoryRouter>);

    fireEvent.click(screen.getByRole('button', { name: /bearbeiten/i }));
    fireEvent.change(screen.getByLabelText('Freitext'), { target: { value: 'Verworfen' } });
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(screen.getByText('Originaltext')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /bearbeiten/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Änderungen speichern' }));
    await waitFor(() => expect(handleUpdateDeck).toHaveBeenCalledWith([
      expect.objectContaining({ body_text: 'Originaltext' }),
    ]));
  });
});
