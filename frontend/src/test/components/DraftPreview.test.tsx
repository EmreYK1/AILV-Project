import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { toggleCourse } from '../coursePicker';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DraftPreview } from '../../components/archive/DraftPreview';
import { JobStatusBar } from '../../components/shared/JobStatusBar';
import { JobContextProvider } from '../../context/JobContext';
import { ArchiveQuestionDetailView } from '../../pages/questions/ArchiveQuestionDetailView';
import * as jobsApi from '../../services/jobsApi';
import * as questionsApi from '../../services/questionsApi';
import type { ArchiveDraft } from '../../types/collectionExtension';
import type { Course } from '../../types/courses';
import type { GeneratedQuestion } from '../../types/generatedQuestion';

vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: true }) }));
vi.mock('../../services/jobsApi', () => ({
  getJobStatus: vi.fn(),
  cancelJob: vi.fn(),
}));

vi.mock('../../services/questionsApi', () => ({
  getCollectionExtensionParameters: vi.fn(),
  startCollectionExtension: vi.fn(),
  getArchiveDrafts: vi.fn(),
  acceptArchiveDrafts: vi.fn(),
  discardArchiveDrafts: vi.fn(),
  regenerateArchiveQuestions: vi.fn(),
  replaceArchiveQuestions: vi.fn(),
}));

const COURSES: Course[] = [
  { id: 'course-1', name: 'Mathematik 1', created_at: '2026-11-01T10:00:00Z', question_count: 2 },
  { id: 'course-2', name: 'Informatik 1', created_at: '2026-11-01T10:00:00Z', question_count: 1 },
];

const EXISTING_QUESTIONS: GeneratedQuestion[] = [
  {
    id: 'existing-1',
    question: 'Bestehende Frage 1',
    type: 'SCQ',
    difficulty: 'easy',
    choices: ['A', 'B'],
    correct_index: 0,
    course_ids: ['course-1', 'course-2'],
  },
  {
    id: 'existing-2',
    question: 'Bestehende Frage 2',
    type: 'SCQ',
    difficulty: 'medium',
    choices: ['C', 'D'],
    correct_index: 1,
    course_ids: ['course-1'],
  },
];

const DRAFTS: ArchiveDraft[] = [
  {
    id: 'draft-1',
    question: 'Neue Frage 1',
    type: 'SCQ',
    difficulty: 'easy',
    choices: ['Richtig', 'Falsch'],
    correct_index: 0,
    duplicate_of: null,
  },
  {
    id: 'draft-2',
    question: 'Doppelte Frage 2',
    type: 'SCQ',
    difficulty: 'medium',
    choices: ['Ja', 'Nein'],
    correct_index: 1,
    duplicate_of: { kind: 'existing', id: 'existing-1' },
  },
  {
    id: 'draft-3',
    question: 'Neue Frage 3',
    type: 'SHORT_ANSWER',
    difficulty: 'hard',
    answer: 'Antwort 3',
    duplicate_of: null,
  },
];

function DetailView({ onReloadCollection }: { onReloadCollection: () => Promise<void> }) {
  const [isResultOpen, setIsResultOpen] = useState(false);
  return (
    <ArchiveQuestionDetailView
      isResultOpen={isResultOpen}
      onResultOpenChange={setIsResultOpen}
      selectedRequestId="req-1"
      selectedTopic="Lineare Algebra"
      archivedQuestions={EXISTING_QUESTIONS}
      isLoadingQuestions={false}
      questionsError={null}
      saveError={null}
      deleteError={null}
      assignmentNotice={null}
      courses={COURSES}
      onSaveQuestionCourses={vi.fn().mockResolvedValue(undefined)}
      onSaveCollectionCourses={vi.fn()}
      onSaveQuestion={vi.fn()}
      saveSuccess={false}
      isEditMode={false}
      editableQuestions={[]}
      isSaving={false}
      isDeleting={false}
      onBackToList={vi.fn()}
      onStartEdit={vi.fn()}
      onArchivedQuestionChange={vi.fn()}
      onCancelEdit={vi.fn()}
      onSaveArchivedQuestions={vi.fn()}
      onReloadCollection={onReloadCollection}
      onDeleteQuestions={vi.fn()}
      onRequestDelete={vi.fn()}
    />
  );
}

function renderDetailView(onReloadCollection = vi.fn().mockResolvedValue(undefined)) {
  return render(
    <MemoryRouter initialEntries={['/archive']}>
      <JobContextProvider>
        <JobStatusBar />
        <DetailView onReloadCollection={onReloadCollection} />
      </JobContextProvider>
    </MemoryRouter>,
  );
}

describe('DraftPreview & Erweiterungsjob-Fortschritt', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(questionsApi.getCollectionExtensionParameters).mockResolvedValue({
      request_id: 'req-1',
      topic: 'Lineare Algebra',
      language: 'de',
      count: 3,
      types: ['SCQ', 'SHORT_ANSWER'],
      difficulty_distribution: { easy: 1, medium: 1, hard: 1 },
      has_context: false,
      has_upload_context: false,
      course_ids: ['course-1'],
    });
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      drafts: [],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('zeigt Fortschritt, Batch-Anzeige und Retry-Hinweis in der JobStatusBar und lädt Entwürfe nach Abschluss', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });

    localStorage.setItem(
      'activeJobId',
      JSON.stringify({ jobId: 'ext-job-1', jobType: 'extend_questions' }),
    );

    vi.mocked(jobsApi.getJobStatus)
      .mockResolvedValueOnce({
        job_id: 'ext-job-1',
        job_type: 'extend_questions',
        status: 'running',
        progress: 40,
        batch_current: 2,
        batch_total: 3,
        batch_retrying: true,
        stage_label: 'Neuer Versuch läuft...',
        result_data: null,
        error_message: null,
      })
      .mockResolvedValueOnce({
        job_id: 'ext-job-1',
        job_type: 'extend_questions',
        status: 'completed',
        progress: 100,
        batch_current: 3,
        batch_total: 3,
        batch_retrying: false,
        stage_label: 'Abgeschlossen',
        result_data: { request_id: 'req-1', questions: [] },
        error_message: null,
      });

    vi.mocked(questionsApi.getArchiveDrafts)
      .mockResolvedValueOnce({ request_id: 'req-1', drafts: [] })
      .mockResolvedValueOnce({ request_id: 'req-1', drafts: DRAFTS });

    renderDetailView();

    expect(await screen.findByText('Teil 2 von 3')).toBeInTheDocument();
    expect(screen.getByText('Neuer Versuch läuft...')).toBeInTheDocument();
    expect(screen.getByText('46%')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    expect(await screen.findByText('Generierung abgeschlossen')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Vorschau neuer Fragen (3)' })).toBeInTheDocument();
    expect(screen.getByDisplayValue('Neue Frage 1')).toBeInTheDocument();
  });

  it('zeigt fehlgeschlagene Erweiterungsjobs mit Fehlermeldung an', async () => {
    localStorage.setItem(
      'activeJobId',
      JSON.stringify({ jobId: 'ext-job-fail', jobType: 'extend_questions' }),
    );

    vi.mocked(jobsApi.getJobStatus).mockResolvedValue({
      job_id: 'ext-job-fail',
      job_type: 'extend_questions',
      status: 'failed',
      progress: 50,
      batch_current: 1,
      batch_total: 2,
      batch_retrying: false,
      stage_label: 'Fehler',
      result_data: null,
      error_message: 'LLM-Kontingent erschöpft.',
    });

    renderDetailView();

    const alerts = await screen.findAllByRole('alert');
    expect(alerts.some((el) => el.textContent?.includes('LLM-Kontingent erschöpft.'))).toBe(true);
  });

  it('kennzeichnet doppelt markierte Fragen, wählt sie standardmäßig ab und erlaubt individuelles An- und Abwählen', async () => {
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      drafts: DRAFTS,
    });

    renderDetailView();

    expect(await screen.findByRole('heading', { name: 'Vorschau neuer Fragen (3)' })).toBeInTheDocument();

    const cb1 = screen.getByRole('checkbox', { name: 'Frage 1 auswählen' });
    const cb2 = screen.getByRole('checkbox', { name: 'Frage 2 auswählen' });
    const cb3 = screen.getByRole('checkbox', { name: 'Frage 3 auswählen' });

    expect(cb1).toBeChecked();
    expect(cb2).not.toBeChecked();
    expect(cb3).toBeChecked();
    expect(screen.getByText(/Mögliches Duplikat \(bereits in Sammlung\)/)).toBeInTheDocument();

    // Gemeinsame LV (course-1) ist vorausgewählt, course-2 nicht.
    expect(screen.getByRole('button', { name: 'Mathematik 1 entfernen' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Informatik 1 entfernen' })).not.toBeInTheDocument();

    // Einzeln ab- und anwählen
    fireEvent.click(cb1);
    expect(cb1).not.toBeChecked();
    fireEvent.click(cb2);
    expect(cb2).toBeChecked();
    expect(screen.getByText(/2 von 3 ausgewählt/)).toBeInTheDocument();
  });

  it('übernimmt nur ausgewählte Fragen inklusive Änderungen und LVs und lädt die Sammlung neu', async () => {
    const onReload = vi.fn().mockResolvedValue(undefined);
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      drafts: DRAFTS,
    });
    vi.mocked(questionsApi.acceptArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      accepted_count: 2,
    });

    renderDetailView(onReload);
    await screen.findByRole('heading', { name: 'Vorschau neuer Fragen (3)' });

    // Frage 1 bearbeiten
    const q1Input = screen.getByDisplayValue('Neue Frage 1');
    fireEvent.change(q1Input, { target: { value: 'Bearbeitete Frage 1' } });

    // Zweite LV zusätzlich auswählen
    await toggleCourse('Informatik 1');

    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen' }));

    await waitFor(() => {
      expect(questionsApi.acceptArchiveDrafts).toHaveBeenCalledWith('req-1', {
        generated_question_ids: ['draft-1', 'draft-3'],
        changes: [
          { generated_question_id: 'draft-1', stem: 'Bearbeitete Frage 1' },
          { generated_question_id: 'draft-3' },
        ],
        course_ids: ['course-1', 'course-2'],
      });
    });

    await waitFor(() => expect(onReload).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('heading', { name: /Vorschau neuer Fragen/ })).not.toBeInTheDocument();
  });

  it('verwirft alle offenen Entwürfe ohne die Sammlung zu verändern und lädt neu', async () => {
    const onReload = vi.fn().mockResolvedValue(undefined);
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      drafts: DRAFTS,
    });
    vi.mocked(questionsApi.discardArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      discarded_count: 3,
    });

    renderDetailView(onReload);
    await screen.findByRole('heading', { name: 'Vorschau neuer Fragen (3)' });

    fireEvent.click(screen.getByRole('button', { name: 'Verwerfen' }));

    await waitFor(() => {
      expect(questionsApi.discardArchiveDrafts).toHaveBeenCalledWith('req-1', [
        'draft-1',
        'draft-2',
        'draft-3',
      ]);
    });
    expect(questionsApi.acceptArchiveDrafts).not.toHaveBeenCalled();
    await waitFor(() => expect(onReload).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('heading', { name: /Vorschau neuer Fragen/ })).not.toBeInTheDocument();
  });

  it('stellt eine nicht entschiedene Vorschau beim erneuten Öffnen nach Neuladen wieder her', async () => {
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      drafts: [DRAFTS[0], DRAFTS[1]],
    });

    const firstRender = renderDetailView();
    expect(await screen.findByRole('heading', { name: 'Vorschau neuer Fragen (2)' })).toBeInTheDocument();
    firstRender.unmount();

    // Erneutes Öffnen der Sammlung (simuliert Neuladen ohne aktiven Job)
    renderDetailView();
    expect(await screen.findByRole('heading', { name: 'Vorschau neuer Fragen (2)' })).toBeInTheDocument();
    expect(screen.getByDisplayValue('Neue Frage 1')).toBeInTheDocument();
    expect(questionsApi.getArchiveDrafts).toHaveBeenCalledTimes(2);
  });

  it('deaktiviert Übernehmen, wenn keine Frage ausgewählt ist', () => {
    render(
      <DraftPreview
        drafts={[DRAFTS[0]]}
        selectedDraftIds={[]}
        selectedCourseIds={[]}
        courses={COURSES}
        onToggleDraft={vi.fn()}
        onDraftChange={vi.fn()}
        onToggleCourse={vi.fn()}
        onAccept={vi.fn()}
        onDiscard={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Übernehmen' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Verwerfen' })).toBeEnabled();
  });
});

describe('Einzelne Frage neu generieren & Vergleichsansicht', () => {
  const ALTERNATIVE: ArchiveDraft = {
    id: 'alt-draft-1',
    question: 'Alternative zu Frage 1',
    type: 'SCQ',
    difficulty: 'easy',
    choices: ['Neu A', 'Neu B'],
    correct_index: 1,
    duplicate_of: null,
    target_question: EXISTING_QUESTIONS[0],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(questionsApi.getCollectionExtensionParameters).mockResolvedValue({
      request_id: 'req-1',
      topic: 'Lineare Algebra',
      language: 'de',
      count: 1,
      types: ['SCQ'],
      difficulty_distribution: { easy: 1, medium: 0, hard: 0 },
      has_context: false,
      has_upload_context: false,
      course_ids: ['course-1'],
    });
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      drafts: [],
    });
  });

  it('startet über "Neu generieren" an der Fragenkarte einen Job und sperrt die Aktion währenddessen', async () => {
    vi.mocked(questionsApi.regenerateArchiveQuestions).mockResolvedValue({
      job_id: 'regen-job-1',
      status: 'pending',
    });
    vi.mocked(jobsApi.getJobStatus).mockResolvedValue({
      job_id: 'regen-job-1',
      job_type: 'extend_questions',
      status: 'running',
      progress: 25,
      batch_current: 1,
      batch_total: 1,
      batch_retrying: false,
      stage_label: 'Generierung läuft...',
      result_data: null,
      error_message: null,
    });

    renderDetailView();
    const regenButtons = await screen.findAllByRole('button', { name: /^Frage \d neu generieren$/ });
    expect(regenButtons).toHaveLength(2);
    expect(regenButtons[0]).toBeEnabled();

    fireEvent.click(regenButtons[0]);

    const dialog = screen.getByRole('dialog', { name: 'Frage neu generieren' });
    fireEvent.change(within(dialog).getByLabelText('Was hat nicht gepasst? (optional)'), {
      target: { value: 'Zu leicht' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Neu generieren' }));

    await waitFor(() => {
      expect(questionsApi.regenerateArchiveQuestions).toHaveBeenCalledWith('req-1', ['existing-1'], 'Zu leicht');
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    // Während der Job aktiv ist, sind alle "Neu generieren"-Buttons gesperrt
    await waitFor(() => {
      screen.getAllByRole('button', { name: /^Frage \d neu generieren$/ }).forEach((btn) => {
        expect(btn).toBeDisabled();
      });
    });
  });

  async function openComparison(): Promise<void> {
    fireEvent.click(await screen.findByRole('button', { name: 'Vergleichen' }));
  }

  it('zeigt bisherige Frage und Alternative nebeneinander an', async () => {
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      drafts: [ALTERNATIVE],
    });

    renderDetailView();
    await openComparison();

    expect(screen.getByRole('dialog', { name: 'Bisherige Frage und Alternative vergleichen' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bisherige Frage' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Neue Alternative' })).toBeInTheDocument();
    expect(screen.getAllByDisplayValue('Bestehende Frage 1').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByDisplayValue('Alternative zu Frage 1')).toBeInTheDocument();
  });

  it('ersetzt die bestehende Frage samt eigenen Änderungen und lädt die Sammlung neu', async () => {
    const onReload = vi.fn().mockResolvedValue(undefined);
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      drafts: [ALTERNATIVE],
    });
    vi.mocked(questionsApi.replaceArchiveQuestions).mockResolvedValue({ request_id: 'req-1', replaced_count: 1 });

    renderDetailView(onReload);
    await openComparison();

    fireEvent.change(screen.getByDisplayValue('Alternative zu Frage 1'), { target: { value: 'Von Hand verbessert' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ersetzen' }));

    await waitFor(() => {
      expect(questionsApi.replaceArchiveQuestions).toHaveBeenCalledWith('req-1', {
        generated_question_ids: ['alt-draft-1'],
        changes: [{ generated_question_id: 'alt-draft-1', stem: 'Von Hand verbessert' }],
      });
    });
    expect(questionsApi.acceptArchiveDrafts).not.toHaveBeenCalled();
    await waitFor(() => expect(onReload).toHaveBeenCalledTimes(1));
  });

  it('übernimmt die Alternative über "Zusätzlich übernehmen" und lädt die Sammlung neu', async () => {
    const onReload = vi.fn().mockResolvedValue(undefined);
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      drafts: [ALTERNATIVE],
    });
    vi.mocked(questionsApi.acceptArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      accepted_count: 1,
    });

    renderDetailView(onReload);
    await openComparison();

    fireEvent.click(screen.getByRole('button', { name: 'Zusätzlich übernehmen' }));

    await waitFor(() => {
      expect(questionsApi.acceptArchiveDrafts).toHaveBeenCalledWith('req-1', {
        generated_question_ids: ['alt-draft-1'],
        changes: [{ generated_question_id: 'alt-draft-1' }],
        course_ids: ['course-1', 'course-2'],
      });
    });
    expect(questionsApi.replaceArchiveQuestions).not.toHaveBeenCalled();
    await waitFor(() => expect(onReload).toHaveBeenCalledTimes(1));
  });

  it('verwirft die Alternative über "Verwerfen", ohne die Frage zu verändern', async () => {
    const onReload = vi.fn().mockResolvedValue(undefined);
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      drafts: [ALTERNATIVE],
    });
    vi.mocked(questionsApi.discardArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      discarded_count: 1,
    });

    renderDetailView(onReload);
    await openComparison();

    fireEvent.click(screen.getByRole('button', { name: 'Verwerfen' }));

    await waitFor(() => {
      expect(questionsApi.discardArchiveDrafts).toHaveBeenCalledWith('req-1', ['alt-draft-1']);
    });
    expect(questionsApi.replaceArchiveQuestions).not.toHaveBeenCalled();
    expect(questionsApi.acceptArchiveDrafts).not.toHaveBeenCalled();
    await waitFor(() => expect(onReload).toHaveBeenCalledTimes(1));
  });

  it('behält die Alternative, wenn der Vergleich nur geschlossen wird', async () => {
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      drafts: [ALTERNATIVE],
    });
    renderDetailView();
    await openComparison();

    fireEvent.click(screen.getByRole('button', { name: 'Modal schließen' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(questionsApi.discardArchiveDrafts).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Vergleichen' })).toBeInTheDocument();
  });

  it('lässt den Vergleich bei einem Fehler mit Meldung offen', async () => {
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
      request_id: 'req-1',
      drafts: [ALTERNATIVE],
    });
    vi.mocked(questionsApi.replaceArchiveQuestions).mockRejectedValue(new Error('Speichern fehlgeschlagen'));
    renderDetailView();
    await openComparison();

    fireEvent.click(screen.getByRole('button', { name: 'Ersetzen' }));

    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Speichern fehlgeschlagen');
  });

  describe('mit mehreren Alternativen', () => {
    const SECOND: ArchiveDraft = {
      ...ALTERNATIVE, id: 'alt-draft-2', question: 'Alternative zu Frage 2', target_question: EXISTING_QUESTIONS[1],
    };

    beforeEach(() => {
      vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
        request_id: 'req-1', drafts: [ALTERNATIVE, SECOND], unrevised_count: 1,
      });
      vi.mocked(questionsApi.replaceArchiveQuestions).mockResolvedValue({ request_id: 'req-1', replaced_count: 1 });
      vi.mocked(questionsApi.discardArchiveDrafts).mockResolvedValue({ request_id: 'req-1', discarded_count: 1 });
    });

    it('geht nach jeder Entscheidung zur nächsten und schließt nach der letzten', async () => {
      renderDetailView();
      await openComparison();
      expect(screen.getByText('1 von 2')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Ersetzen' }));
      const dialog = screen.getByRole('dialog');
      expect(await within(dialog).findByDisplayValue('Alternative zu Frage 2')).toBeInTheDocument();
      expect(within(dialog).getByDisplayValue('Bestehende Frage 2')).toBeInTheDocument();
      await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Verwerfen' })).toBeEnabled());

      fireEvent.click(within(dialog).getByRole('button', { name: 'Verwerfen' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(questionsApi.discardArchiveDrafts).toHaveBeenCalledWith('req-1', ['alt-draft-2']);
    });

    it('blättert, ohne Änderungen zu verlieren', async () => {
      renderDetailView();
      await openComparison();
      fireEvent.change(screen.getByDisplayValue('Alternative zu Frage 1'), { target: { value: 'Geändert' } });

      fireEvent.click(screen.getByRole('button', { name: 'Nächste Alternative' }));
      expect(screen.getByDisplayValue('Alternative zu Frage 2')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Vorherige Alternative' }));

      expect(screen.getByDisplayValue('Geändert')).toBeInTheDocument();
    });

    it('ersetzt erst nach Rückfrage alle auf einmal', async () => {
      renderDetailView();
      fireEvent.click(await screen.findByRole('button', { name: 'Alle ersetzen' }));
      expect(questionsApi.replaceArchiveQuestions).not.toHaveBeenCalled();

      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Alle ersetzen' }));

      await waitFor(() => expect(questionsApi.replaceArchiveQuestions).toHaveBeenCalledWith('req-1', {
        generated_question_ids: ['alt-draft-1', 'alt-draft-2'],
        changes: [{ generated_question_id: 'alt-draft-1' }, { generated_question_id: 'alt-draft-2' }],
      }));
      await waitFor(() => expect(screen.queryByText(/Neue Alternativen zu/)).not.toBeInTheDocument());
    });

    it('nennt Fragen ohne brauchbare neue Fassung', async () => {
      renderDetailView();

      expect(await screen.findByText(/Zu 1 markierten Frage hat die KI keine/)).toBeInTheDocument();
    });
  });
});
