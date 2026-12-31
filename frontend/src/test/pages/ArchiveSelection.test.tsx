import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../error-handling/AppErrors';
import { ArchivePage } from '../../pages/questions/ArchivePage';
import * as questionsApi from '../../services/questionsApi';
import type { GeneratedQuestion } from '../../types/generatedQuestion';
import { buildArchiveCollectionUrl } from '../../utils/archiveUrl';

const context = vi.hoisted(() => ({ activeJob: null as unknown, addJob: vi.fn(), dismissJob: vi.fn() }));
vi.mock('../../context/JobContext', () => ({ useJobContext: () => context }));
vi.mock('../../services/coursesApi', () => ({ listCourses: vi.fn().mockResolvedValue([]) }));
vi.mock('../../services/questionsApi');

const QUESTIONS: GeneratedQuestion[] = (['easy', 'easy', 'hard'] as const).map((difficulty, index) => ({
  id: `q${index + 1}`, question: `Text ${index + 1}`, type: 'SHORT_ANSWER', difficulty, answer: 'A', course_ids: [],
}));

function mockCollection(questions: GeneratedQuestion[]): void {
  vi.mocked(questionsApi.getArchiveQuestions).mockResolvedValue({
    request_id: 'req-1', topic: 'Datenbanken', language: 'de', questions,
  });
}

async function renderCollection(): Promise<void> {
  const router = createMemoryRouter(
    [{ path: '/archive', element: <ArchivePage /> }],
    { initialEntries: [buildArchiveCollectionUrl('req-1')] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByDisplayValue('Text 1');
}

function mark(number: number): void {
  fireEvent.click(screen.getByRole('checkbox', { name: `Frage ${number} markieren` }));
}

function confirmDeletion(): void {
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Endgültig löschen' }));
}

describe('Fragen im Archiv löschen und neu generieren', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    context.activeJob = null;
    vi.mocked(questionsApi.getArchiveTopics).mockResolvedValue({ topics: [] });
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({ request_id: 'req-1', drafts: [] });
    vi.mocked(questionsApi.deleteArchiveQuestions).mockResolvedValue({
      request_id: 'req-1', deleted_count: 1, collection_deleted: false,
    });
    vi.mocked(questionsApi.regenerateArchiveQuestions).mockResolvedValue({ job_id: 'job-1', status: 'pending' });
    mockCollection(QUESTIONS);
  });

  it('löscht eine einzelne Frage erst nach Rückfrage', async () => {
    await renderCollection();

    fireEvent.click(screen.getByRole('button', { name: 'Frage 2 löschen' }));
    expect(questionsApi.deleteArchiveQuestions).not.toHaveBeenCalled();
    mockCollection([QUESTIONS[0], QUESTIONS[2]]);
    confirmDeletion();

    await waitFor(() => expect(screen.queryByDisplayValue('Text 2')).not.toBeInTheDocument());
    expect(questionsApi.deleteArchiveQuestions).toHaveBeenCalledWith('req-1', ['q2']);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('löscht alle markierten Fragen und kehrt nach der letzten zur Liste zurück', async () => {
    vi.mocked(questionsApi.deleteArchiveQuestions).mockResolvedValue({
      request_id: 'req-1', deleted_count: 3, collection_deleted: true,
    });
    await renderCollection();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Alle markieren' }));
    expect(screen.getByText('3 von 3 markiert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Markierte löschen' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('wird sie ebenfalls gelöscht');
    confirmDeletion();

    expect(await screen.findByText(/Der Archiv-Eintrag wurde entfernt/)).toBeInTheDocument();
    expect(questionsApi.deleteArchiveQuestions).toHaveBeenCalledWith('req-1', ['q1', 'q2', 'q3']);
  });

  it('behält alles und erklärt es, wenn noch eine Generierung läuft', async () => {
    vi.mocked(questionsApi.deleteArchiveQuestions).mockRejectedValue(new ApiError('unfinished job', 409));
    await renderCollection();

    fireEvent.click(screen.getByRole('button', { name: 'Frage 1 löschen' }));
    confirmDeletion();

    expect(await screen.findByText(/läuft bereits eine Erweiterung/)).toBeInTheDocument();
    expect(screen.getByDisplayValue('Text 1')).toBeInTheDocument();
  });

  it('generiert markierte Fragen mit einer gemeinsamen Anmerkung neu', async () => {
    await renderCollection();
    mark(1);
    mark(3);

    fireEvent.click(screen.getByRole('button', { name: 'Markierte neu generieren' }));
    const dialog = screen.getByRole('dialog', { name: '2 Fragen neu generieren' });
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Mehr Praxisbezug' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Neu generieren' }));

    await waitFor(() => expect(context.addJob).toHaveBeenCalledWith('job-1', 'extend_questions'));
    expect(questionsApi.regenerateArchiveQuestions).toHaveBeenCalledWith('req-1', ['q1', 'q3'], 'Mehr Praxisbezug');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Frage 1 markieren' })).not.toBeChecked();
  });

  it('lässt Dialog und Anmerkung bei einem Fehler stehen', async () => {
    vi.mocked(questionsApi.regenerateArchiveQuestions).mockRejectedValue(new ApiError('job_active', 409));
    await renderCollection();

    fireEvent.click(screen.getByRole('button', { name: 'Frage 1 neu generieren' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Zu leicht' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Neu generieren' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('läuft bereits');
    expect(within(dialog).getByRole('textbox')).toHaveValue('Zu leicht');
  });

  it('lässt ausgeblendete Fragen bei der Auswahl aus', async () => {
    await renderCollection();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Alle markieren' }));

    fireEvent.click(screen.getByRole('button', { name: 'Schwer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Markierte löschen' }));
    confirmDeletion();

    await waitFor(() => expect(questionsApi.deleteArchiveQuestions).toHaveBeenCalledWith('req-1', ['q3']));
  });

  it('zeigt die Alternative einer gelöschten Frage als gewöhnlichen Entwurf', async () => {
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      drafts: [{ ...QUESTIONS[0], id: 'd1', question: 'Neue Fassung', target_question: QUESTIONS[0] }],
    });
    await renderCollection();
    await screen.findByRole('button', { name: 'Vergleichen' });

    fireEvent.click(screen.getByRole('button', { name: 'Frage 1 löschen' }));
    confirmDeletion();

    expect(await screen.findByRole('heading', { name: 'Vorschau neuer Fragen (1)' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Vergleichen' })).not.toBeInTheDocument();
  });

  it('markiert nach der ersten Frage weitere per Klick auf die Karte', async () => {
    await renderCollection();
    const second = screen.getByRole('checkbox', { name: 'Frage 2 markieren' });

    fireEvent.click(screen.getByDisplayValue('Text 2'));
    expect(second).not.toBeChecked();

    mark(1);
    fireEvent.click(screen.getByDisplayValue('Text 2'));
    expect(second).toBeChecked();
    fireEvent.click(screen.getByText('Frage 2 von 3'));
    expect(second).not.toBeChecked();
    fireEvent.click(second);
    expect(second).toBeChecked();
    fireEvent.click(screen.getAllByText('Erwartete Antwort:')[1]);
    expect(second).not.toBeChecked();
  });

  it('markiert nicht, wenn an der Karte ein Knopf gedrückt oder Text ausgewählt wird', async () => {
    await renderCollection();
    mark(1);

    fireEvent.click(screen.getByRole('button', { name: 'Frage 2 löschen' }));
    const text = screen.getByDisplayValue<HTMLTextAreaElement>('Text 3');
    text.setSelectionRange(0, 4);
    fireEvent.click(text);

    expect(screen.getByText('1 von 3 markiert')).toBeInTheDocument();
  });

  it('bearbeitet eine einzelne Frage direkt an der Karte und speichert nur sie', async () => {
    const saved = { ...QUESTIONS[1], question: 'Neuer Text' };
    vi.mocked(questionsApi.updateArchiveQuestions).mockResolvedValue({
      request_id: 'req-1', topic: 'Datenbanken', language: 'de', questions: [QUESTIONS[0], QUESTIONS[2], saved],
    });
    await renderCollection();

    fireEvent.click(screen.getByRole('button', { name: 'Frage 2 bearbeiten' }));
    const dialog = screen.getByRole('dialog', { name: 'Frage bearbeiten' });
    fireEvent.change(within(dialog).getByLabelText('Fragetext'), { target: { value: 'Neuer Text' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(questionsApi.updateArchiveQuestions).toHaveBeenCalledWith('req-1', [saved]);
    expect(screen.getAllByLabelText<HTMLTextAreaElement>('Fragetext').map((field) => field.value))
      .toEqual(['Text 1', 'Neuer Text', 'Text 3']);
    expect(screen.getByText(/erfolgreich aktualisiert/)).toBeInTheDocument();
  });

  it('behält die Eingaben, wenn das Speichern einer einzelnen Frage scheitert', async () => {
    vi.mocked(questionsApi.updateArchiveQuestions).mockRejectedValue(new ApiError('invalid', 422, 'validation_error'));
    await renderCollection();

    fireEvent.click(screen.getByRole('button', { name: 'Frage 1 bearbeiten' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Fragetext'), { target: { value: 'Neu' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('prüfen Sie Ihre Eingaben');
    expect(within(dialog).getByLabelText('Fragetext')).toHaveValue('Neu');
  });

  it('fragt nach, bevor Änderungen an einer einzelnen Frage verloren gehen', async () => {
    await renderCollection();

    fireEvent.click(screen.getByRole('button', { name: 'Frage 1 bearbeiten' }));
    fireEvent.change(within(screen.getByRole('dialog')).getByLabelText('Fragetext'), { target: { value: 'Neu' } });
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Verwerfen' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('Text 1')).toBeInTheDocument();
    expect(questionsApi.updateArchiveQuestions).not.toHaveBeenCalled();
  });

  it('bietet beim Bearbeiten weder Markieren noch Löschen an', async () => {
    await renderCollection();
    fireEvent.click(screen.getByRole('button', { name: 'Bearbeiten' }));

    expect(screen.queryByRole('checkbox', { name: 'Alle markieren' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Frage 1 löschen' })).not.toBeInTheDocument();
  });
});
