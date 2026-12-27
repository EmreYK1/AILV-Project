import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../error-handling/AppErrors';
import { ArchivePage } from '../../pages/questions/ArchivePage';
import { SlidesArchivePage } from '../../pages/slides/SlidesArchivePage';
import { SlidesDeckDetailPage } from '../../pages/slides/SlidesDeckDetailPage';
import * as coursesApi from '../../services/coursesApi';
import * as questionsApi from '../../services/questionsApi';
import * as slidesApi from '../../services/slidesApi';

vi.mock('../../context/JobContext', () => ({
  useJobContext: () => ({ activeJob: null, addJob: vi.fn(), dismissJob: vi.fn() }),
}));
vi.mock('../../services/coursesApi');
vi.mock('../../services/questionsApi');
vi.mock('../../services/slidesApi');

const COURSES = [
  { id: 'course-a', name: 'DevSec', created_at: '', question_count: 0 },
  { id: 'course-b', name: 'Geschichte', created_at: '', question_count: 0 },
];
const TOPIC = {
  request_id: 'req-1', topic: 'Dragonball', language: 'de', question_count: 2, types: [],
  created_at: '2026-01-10T10:00:00Z', finalized_at: '2026-01-10T10:00:00Z',
};
const DECK = {
  id: 'deck-1', request_id: null, name: 'Dragonball', created_at: null, slide_count: 1, course_ids: ['course-a'],
};
const SLIDE = {
  id: 's1', position: 1, slide_type: 'content', title: 'Start', bullets: [], body_text: 'Alt', examples: [], created_at: null,
};

function renderAt(path: string): void {
  const router = createMemoryRouter(
    [
      { path: '/archive', element: <ArchivePage /> },
      { path: '/slides/archive', element: <SlidesArchivePage /> },
      { path: '/slides/archive/:deckId', element: <SlidesDeckDetailPage /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
}

async function dragTo(courseName: string): Promise<void> {
  const course = await screen.findByRole('button', { name: courseName });
  const row = (await screen.findByRole('heading', { name: 'Dragonball' })).closest('[draggable]') as HTMLElement;
  const dataTransfer = { setData: vi.fn(), setDragImage: vi.fn() };
  fireEvent.dragStart(row, { dataTransfer });
  fireEvent.dragOver(course, { dataTransfer });
  fireEvent.drop(course, { dataTransfer });
  fireEvent.dragEnd(row, { dataTransfer });
}

async function rename(openButton: string, title: string): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: openButton }));
  const dialog = screen.getByRole('dialog', { name: 'Titel ändern' });
  fireEvent.change(within(dialog).getByLabelText('Titel'), { target: { value: title } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(coursesApi.listCourses).mockResolvedValue(COURSES);
  vi.mocked(coursesApi.updateCollectionCourses).mockResolvedValue();
  vi.mocked(questionsApi.getArchiveTopics).mockResolvedValue({ topics: [TOPIC] });
  vi.mocked(questionsApi.renameCollection).mockResolvedValue();
  vi.mocked(slidesApi.listDecks).mockResolvedValue({ decks: [DECK] });
  vi.mocked(slidesApi.renameDeck).mockResolvedValue();
  vi.mocked(slidesApi.setDeckCourses).mockResolvedValue({ deck_id: 'deck-1', course_ids: ['course-a', 'course-b'] });
});

describe('Einträge im Archiv auf eine Lehrveranstaltung ziehen', () => {
  it('ordnet die ganze Fragensammlung zusätzlich zu', async () => {
    renderAt('/archive');
    await dragTo('Geschichte');

    expect(await screen.findByText('„Dragonball“ wurde der Lehrveranstaltung „Geschichte“ zugeordnet.')).toBeInTheDocument();
    expect(coursesApi.updateCollectionCourses).toHaveBeenCalledWith('req-1', ['course-b'], []);
  });

  it('meldet, wenn die Fragensammlung nicht zugeordnet werden konnte', async () => {
    vi.mocked(coursesApi.updateCollectionCourses).mockRejectedValue(new ApiError('Course not found', 404));
    renderAt('/archive');
    await dragTo('Geschichte');

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dragonball' })).toBeInTheDocument();
    expect(screen.queryByText(/zugeordnet\.$/)).not.toBeInTheDocument();
  });

  it('behält beim Foliendeck die bisherigen Lehrveranstaltungen', async () => {
    renderAt('/slides/archive');
    await dragTo('Geschichte');

    expect(await screen.findByText('DevSec, Geschichte')).toBeInTheDocument();
    expect(slidesApi.setDeckCourses).toHaveBeenCalledWith('deck-1', ['course-a', 'course-b']);
  });

  it('ordnet nichts zu, wenn etwas anderes als ein Eintrag abgelegt wird', async () => {
    renderAt('/archive');
    fireEvent.drop(await screen.findByRole('button', { name: 'Geschichte' }));

    expect(coursesApi.updateCollectionCourses).not.toHaveBeenCalled();
  });
});

describe('Titel im Archiv ändern', () => {
  it('benennt eine Fragensammlung in der Liste um', async () => {
    renderAt('/archive');
    await rename('Thema Dragonball umbenennen', '  Prüfung WS26 ');

    expect(await screen.findByRole('heading', { name: 'Prüfung WS26' })).toBeInTheDocument();
    expect(questionsApi.renameCollection).toHaveBeenCalledWith('req-1', 'Prüfung WS26');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('benennt eine geöffnete Fragensammlung um', async () => {
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({ request_id: 'req-1', drafts: [] });
    vi.mocked(questionsApi.getArchiveQuestions).mockResolvedValue({
      request_id: 'req-1', topic: 'Dragonball', language: 'de', questions: [],
    });
    renderAt('/archive');
    fireEvent.click(await screen.findByRole('button', { name: 'Thema Dragonball öffnen' }));
    await rename('Titel ändern', 'Prüfung WS26');

    expect(await screen.findByRole('heading', { name: 'Prüfung WS26' })).toBeInTheDocument();
  });

  it('lässt zu kurze Titel nicht zu und behält die Eingabe bei einem Fehler', async () => {
    vi.mocked(slidesApi.renameDeck).mockRejectedValue(new ApiError('kaputt', 500));
    renderAt('/slides/archive');
    await rename('Deck Dragonball umbenennen', ' ab ');
    expect(slidesApi.renameDeck).not.toHaveBeenCalled();

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Titel'), { target: { value: 'Vorlesung 1' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));

    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Titel')).toHaveValue('Vorlesung 1');
  });

  it('behält beim Umbenennen eines Decks ungespeicherte Folienänderungen', async () => {
    vi.mocked(slidesApi.getDeck).mockResolvedValue({ ...DECK, slides: [SLIDE] });
    renderAt('/slides/archive/deck-1');
    fireEvent.click(await screen.findByRole('button', { name: 'Folien bearbeiten' }));
    fireEvent.change(screen.getByLabelText('Freitext'), { target: { value: 'Neu' } });
    await rename('Titel ändern', 'Vorlesung 1');

    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Vorlesung 1' })).toBeInTheDocument());
    expect(slidesApi.renameDeck).toHaveBeenCalledWith('deck-1', 'Vorlesung 1');
    expect(screen.getByLabelText('Freitext')).toHaveValue('Neu');
  });
});
