import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { DataRouter } from '../DataRouter';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ArchivePage } from '../../pages/questions/ArchivePage';
import { listCourses, setQuestionCourses } from '../../services/coursesApi';
import { deleteArchiveEntry, getArchiveTopics, getArchiveQuestions, updateArchiveQuestions } from '../../services/questionsApi';
import type { Course } from '../../types/courses';
import type { ArchiveTopic } from '../../types/api';
import type { GeneratedQuestion } from '../../types/generatedQuestion';

vi.mock('../../context/JobContext', () => ({
  useJobContext: () => ({ activeJob: null, addJob: vi.fn(), dismissJob: vi.fn() }),
}));

vi.mock('../../services/coursesApi', () => ({
  listCourses: vi.fn(),
  setQuestionCourses: vi.fn(),
}));

vi.mock('../../services/questionsApi', () => ({
  getArchiveTopics: vi.fn(),
  getArchiveQuestions: vi.fn(),
  updateArchiveQuestions: vi.fn(),
  deleteArchiveEntry: vi.fn(),
  getCollectionExtensionParameters: vi.fn().mockResolvedValue({
    request_id: 'req-1',
    topic: 'Test',
    language: 'de',
    count: 10,
    types: ['SCQ'],
    difficulty_distribution: { easy: 1, medium: 0, hard: 0 },
    has_context: false,
    has_upload_context: false,
    course_ids: [],
  }),
  startCollectionExtension: vi.fn(),
  getArchiveDrafts: vi.fn().mockResolvedValue({ request_id: 'req-1', drafts: [] }),
  acceptArchiveDrafts: vi.fn(),
  discardArchiveDrafts: vi.fn(),
}));

const mockListCourses = vi.mocked(listCourses);
const mockSetQuestionCourses = vi.mocked(setQuestionCourses);
const mockGetArchiveTopics = vi.mocked(getArchiveTopics);
const mockGetArchiveQuestions = vi.mocked(getArchiveQuestions);

const MATH_COURSE: Course = {
  id: 'c-math',
  name: 'Mathematik 1',
  created_at: '2026-11-01T10:00:00Z',
  question_count: 5,
};

const SWE_COURSE: Course = {
  id: 'c-swe',
  name: 'Software Engineering',
  created_at: '2026-11-01T10:00:00Z',
  question_count: 3,
};

const TOPIC_ALGEBRA_ALL: ArchiveTopic = {
  request_id: 'req-algebra',
  topic: 'Lineare Algebra',
  language: 'de',
  question_count: 4,
  types: ['MCQ'],
  created_at: '2026-11-01T10:00:00Z',
  finalized_at: '2026-11-01T10:05:00Z',
};

const TOPIC_ALGEBRA_MATH: ArchiveTopic = {
  ...TOPIC_ALGEBRA_ALL,
  question_count: 2,
};

const TOPIC_ALGEBRA_SWE: ArchiveTopic = {
  ...TOPIC_ALGEBRA_ALL,
  question_count: 2,
};

const TOPIC_GENERAL: ArchiveTopic = {
  request_id: 'req-general',
  topic: 'Allgemeinwissen',
  language: 'de',
  question_count: 3,
  types: ['MCQ'],
  created_at: '2026-11-02T10:00:00Z',
  finalized_at: '2026-11-02T10:05:00Z',
};

const QUESTIONS_ALGEBRA_MATH: GeneratedQuestion[] = [
  {
    id: 'q-1',
    question: 'Was ist der Rang einer Matrix?',
    type: 'MCQ',
    difficulty: 'medium',
    choices: ['A', 'B'],
    correct_index: 0,
    course_ids: ['c-math', 'c-swe'],
  },
  {
    id: 'q-2',
    question: 'Was ist ein Eigenwert?',
    type: 'MCQ',
    difficulty: 'easy',
    choices: ['A', 'B'],
    correct_index: 0,
    course_ids: ['c-math'],
  },
];

const setupDefaultMocks = () => {
  mockListCourses.mockResolvedValue([MATH_COURSE, SWE_COURSE]);
  mockGetArchiveTopics.mockImplementation(async (_search, filter) => {
    if (filter?.unassigned) {
      return { topics: [TOPIC_GENERAL] };
    }
    if (filter?.courseIds?.includes('c-math') && filter?.courseIds?.length === 1) {
      return { topics: [TOPIC_ALGEBRA_MATH] };
    }
    if (filter?.courseIds?.includes('c-swe') && filter?.courseIds?.length === 1) {
      return { topics: [TOPIC_ALGEBRA_SWE] };
    }
    if (filter?.courseIds && filter.courseIds.length > 1) {
      return { topics: [TOPIC_ALGEBRA_ALL] };
    }
    return { topics: [TOPIC_ALGEBRA_ALL, TOPIC_GENERAL] };
  });
};

describe('SCRUM-11: Fragenarchiv nach Lehrveranstaltungen filtern und gruppieren', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupDefaultMocks();
    mockSetQuestionCourses.mockResolvedValue({ question_id: 'q-1', course_ids: ['c-math'] });
  });

  it('1. Filter-Auswahl: zeigt Alle, Ohne LV / Allgemein und eigene Lehrveranstaltungen an', async () => {
    render(<ArchivePage />, { wrapper: DataRouter });

    expect(await screen.findByRole('button', { name: 'Alle' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ohne LV / Allgemein' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Mathematik 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Software Engineering' })).toBeInTheDocument();

    // Standardmäßig ist "Alle" aktiv
    expect(screen.getByRole('button', { name: 'Alle' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Mathematik 1' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('2. Filterwechsel auf Ohne LV / Allgemein ruft Backend mit unassigned=true auf', async () => {
    render(<ArchivePage />, { wrapper: DataRouter });
    await screen.findByRole('button', { name: 'Alle' });

    const btnUnassigned = screen.getByRole('button', { name: 'Ohne LV / Allgemein' });
    fireEvent.click(btnUnassigned);

    await waitFor(() => {
      expect(mockGetArchiveTopics).toHaveBeenCalledWith(undefined, { unassigned: true });
    });

    expect(screen.getByRole('heading', { name: 'Allgemein' })).toBeInTheDocument();
    expect(screen.getByText('Allgemeinwissen')).toBeInTheDocument();
  });

  it('3. Filterwechsel auf eine Lehrveranstaltung ruft Backend mit course_id auf', async () => {
    render(<ArchivePage />, { wrapper: DataRouter });
    await screen.findByRole('button', { name: 'Mathematik 1' });

    const btnMath = screen.getByRole('button', { name: 'Mathematik 1' });
    fireEvent.click(btnMath);

    await waitFor(() => {
      expect(mockGetArchiveTopics).toHaveBeenCalledWith(undefined, { courseIds: ['c-math'] });
    });

    expect(screen.getByRole('heading', { name: 'Mathematik 1' })).toBeInTheDocument();
    expect(screen.getByText('Lineare Algebra')).toBeInTheDocument();
    // Unter Mathe werden nur 2 Fragen gezählt (gemischte Daten)
    expect(screen.getByText('2 Fragen')).toBeInTheDocument();
  });

  it('4. Mehrfachauswahl mit ODER-Logik: zeigt mehrere Gruppen mit passenden Themen an', async () => {
    render(<ArchivePage />, { wrapper: DataRouter });
    await screen.findByRole('button', { name: 'Mathematik 1' });

    // Beide LVs auswählen
    fireEvent.click(screen.getByRole('button', { name: 'Mathematik 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Software Engineering' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Mathematik 1' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Software Engineering' })).toBeInTheDocument();
    });

    // Thema "Lineare Algebra" taucht in beiden Gruppen auf
    await waitFor(() => {
      const headings = screen.getAllByRole('heading', { name: 'Lineare Algebra' });
      expect(headings).toHaveLength(2);
    });

    // Klick auf "Alle" setzt den Filter zurück: Thema taucht nur EINMAL auf
    fireEvent.click(screen.getByRole('button', { name: 'Alle' }));
    await waitFor(() => {
      expect(screen.getAllByRole('heading', { name: 'Lineare Algebra' })).toHaveLength(1);
    });
  });

  it('5. Leere Gruppen: zeigt verständliche Meldung "Keine Fragen für diese LV gefunden"', async () => {
    mockGetArchiveTopics.mockImplementation(async (_search, filter) => {
      if (filter?.courseIds?.includes('c-math')) {
        return { topics: [] };
      }
      return { topics: [TOPIC_ALGEBRA_ALL] };
    });

    render(<ArchivePage />, { wrapper: DataRouter });
    await screen.findByRole('button', { name: 'Mathematik 1' });

    fireEvent.click(screen.getByRole('button', { name: 'Mathematik 1' }));
    await waitFor(() => {
      expect(screen.getByText('Keine Fragen für diese LV gefunden')).toBeInTheDocument();
    });
  });

  it('6. Detailansicht & Filtererhalt: Filter bleibt beim Öffnen erhalten und filtert Fragen', async () => {
    mockGetArchiveQuestions.mockResolvedValue({
      request_id: 'req-algebra',
      topic: 'Lineare Algebra',
      language: 'de',
      questions: QUESTIONS_ALGEBRA_MATH,
    });

    render(<ArchivePage />, { wrapper: DataRouter });
    await screen.findByRole('button', { name: 'Mathematik 1' });

    // Filter setzen
    fireEvent.click(screen.getByRole('button', { name: 'Mathematik 1' }));
    await screen.findByRole('heading', { name: 'Mathematik 1' });

    // Thema öffnen
    const topicCard = await screen.findByRole('button', { name: /Thema Lineare Algebra öffnen/i });
    fireEvent.click(topicCard);

    // Backend-Aufruf für Fragen mit Filter
    await waitFor(() => {
      expect(mockGetArchiveQuestions).toHaveBeenCalledWith('req-algebra', { courseIds: ['c-math'] });
    });

    // Detailansicht zeigt Filter-Badge
    expect(screen.getByTestId('archive-active-filter')).toHaveTextContent('Filter aktiv: Mathematik 1');
    expect(screen.getAllByText('Was ist der Rang einer Matrix?')[0]).toBeInTheDocument();

    // Zurück zur Liste: Filter ist immer noch aktiv
    fireEvent.click(screen.getByRole('button', { name: /Zurück zur Liste/i }));
    expect(await screen.findByRole('heading', { name: 'Mathematik 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mathematik 1' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('7. Kombination mit Textsuche: Suchbegriff und LV-Filter werden zusammen verwendet', async () => {
    mockGetArchiveQuestions.mockResolvedValue({
      request_id: 'req-algebra',
      topic: 'Lineare Algebra',
      language: 'de',
      questions: [
        {
          id: 'q1',
          question: 'Was ist eine Matrix?',
          type: 'SCQ',
          difficulty: 'easy',
          choices: ['Zahlenschema', 'Vektor'],
          correct_index: 0,
          course_ids: ['c-math'],
        },
        {
          id: 'q2',
          question: 'Was ist die Determinante?',
          type: 'SCQ',
          difficulty: 'medium',
          choices: ['Skalar', 'Vektor'],
          correct_index: 0,
          course_ids: ['c-math'],
        },
      ],
    });

    render(<ArchivePage />, { wrapper: DataRouter });
    await screen.findByRole('button', { name: 'Mathematik 1' });

    fireEvent.click(screen.getByRole('button', { name: 'Mathematik 1' }));

    const searchInput = screen.getByPlaceholderText(/Nach Thema oder Frageinhalt suchen/i);
    fireEvent.change(searchInput, { target: { value: 'Determinante' } });

    await waitFor(() => {
      expect(mockGetArchiveTopics).toHaveBeenCalledWith('Determinante', { courseIds: ['c-math'] });
    });

    // Thema öffnen
    const topicCard = await screen.findByRole('button', { name: /Thema Lineare Algebra öffnen/i });
    fireEvent.click(topicCard);

    // Detailansicht zeigt Filter-Badge mit Suche und nur die passende Frage
    expect(await screen.findByTestId('archive-active-filter')).toHaveTextContent('Filter aktiv: Mathematik 1 (Suche: "Determinante")');
    expect(screen.getAllByText('Was ist die Determinante?')[0]).toBeInTheDocument();
    expect(screen.queryByText('Was ist eine Matrix?')).not.toBeInTheDocument();
  });

  it('8. Speichern aktualisiert den aktiven Filter und zeigt an, wenn die Frage dadurch verschwindet', async () => {
    let assignmentSaved = false;
    mockGetArchiveQuestions.mockImplementation(async () => ({
      request_id: 'req-algebra',
      topic: 'Lineare Algebra',
      language: 'de',
      questions: assignmentSaved ? [] : [
        {
          id: 'q-1',
          question: 'Was ist eine Matrix?',
          type: 'SCQ',
          difficulty: 'easy',
          choices: ['Tabelle', 'Text'],
          correct_index: 0,
          course_ids: ['c-math'],
        },
      ],
    }));
    mockSetQuestionCourses.mockImplementation(async (_questionId, courseIds) => {
      assignmentSaved = true;
      return { question_id: 'q-1', course_ids: courseIds };
    });

    render(<ArchivePage />, { wrapper: DataRouter });
    await screen.findByRole('button', { name: 'Mathematik 1' });
    fireEvent.click(screen.getByRole('button', { name: 'Mathematik 1' }));
    const topicCard = await screen.findByRole('button', { name: /Thema Lineare Algebra öffnen/i });
    fireEvent.click(topicCard);

    expect((await screen.findAllByText('Was ist eine Matrix?'))[0]).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'LV-Zuordnung ändern' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Mathematik 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Die Frage passt nicht mehr zum aktiven Filter');
    expect(mockSetQuestionCourses).toHaveBeenCalledWith('q-1', []);
    expect(screen.queryByText('Was ist eine Matrix?')).not.toBeInTheDocument();
  });

  const FILTERS: Array<[string, string[], number]> = [
    ['ohne Filter', [], 1],
    ['mit einer LV', ['Mathematik 1'], 1],
    ['mit mehreren LVs', ['Mathematik 1', 'Software Engineering'], 2],
    ['mit „Ohne LV“', ['Ohne LV / Allgemein'], 1],
  ];

  async function renderWithFilter(buttons: string[], visibleCards: number) {
    render(<ArchivePage />, { wrapper: DataRouter });
    await screen.findByRole('button', { name: 'Mathematik 1' });
    buttons.forEach((name) => fireEvent.click(screen.getByRole('button', { name })));
    await waitFor(() => expect(topicCards()).toHaveLength(visibleCards));
  }

  const topicCards = () => screen.queryAllByRole('button', { name: /Thema Lineare Algebra öffnen/i });

  it.each(FILTERS)('9. Ein gelöschter Eintrag verschwindet sofort überall (%s)', async (_name, buttons, cards) => {
    mockGetArchiveTopics.mockResolvedValue({ topics: [TOPIC_ALGEBRA_ALL] });
    vi.mocked(deleteArchiveEntry).mockResolvedValue({ success: true, message: '' } as never);
    await renderWithFilter(buttons, cards);

    fireEvent.click(screen.getAllByRole('button', { name: /löschen/i })[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Endgültig löschen' }));

    await waitFor(() => expect(topicCards()).toHaveLength(0));
  });

  it.each(FILTERS)('10. Nach einer LV-Änderung stimmen Gruppen und Anzahlen (%s)', async (_name, buttons, cards) => {
    let questionCount = 4;
    mockGetArchiveTopics.mockImplementation(async () => ({
      topics: [{ ...TOPIC_ALGEBRA_ALL, question_count: questionCount }],
    }));
    mockGetArchiveQuestions.mockResolvedValue({
      request_id: 'req-algebra', topic: 'Lineare Algebra', language: 'de',
      questions: [QUESTIONS_ALGEBRA_MATH[0]],
    });
    mockSetQuestionCourses.mockImplementation(async () => {
      questionCount = 3;
      return { question_id: 'q-1', course_ids: [] };
    });
    await renderWithFilter(buttons, cards);

    fireEvent.click(topicCards()[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'LV-Zuordnung ändern' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Mathematik 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Mathematik 1' })).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Zurück zur Liste/i }));

    await waitFor(() => expect(screen.getAllByText('3 Fragen')).toHaveLength(cards));
  });

  it.each(FILTERS)('11. Nach dem Speichern sind nur gefilterte Fragen sichtbar (%s)', async (_name, buttons, cards) => {
    mockGetArchiveTopics.mockResolvedValue({ topics: [TOPIC_ALGEBRA_ALL] });
    const collection = { request_id: 'req-algebra', topic: 'Lineare Algebra', language: 'de' };
    mockGetArchiveQuestions.mockResolvedValue({ ...collection, questions: [QUESTIONS_ALGEBRA_MATH[0]] });
    vi.mocked(updateArchiveQuestions).mockResolvedValue({ ...collection, questions: QUESTIONS_ALGEBRA_MATH });
    await renderWithFilter(buttons, cards);

    fireEvent.click(topicCards()[0]);
    fireEvent.click(await screen.findByRole('button', { name: /Bearbeiten/i }));
    fireEvent.click(screen.getByRole('button', { name: /Speichern/i }));

    expect(await screen.findByText(/erfolgreich aktualisiert/i)).toBeInTheDocument();
    expect(screen.getAllByText('Was ist der Rang einer Matrix?').length).toBeGreaterThan(0);
    expect(screen.queryByText('Was ist ein Eigenwert?')).not.toBeInTheDocument();
  });

  it('12. Eine Frage bleibt beim Bearbeiten sichtbar, auch wenn der Suchbegriff verschwindet', async () => {
    const collection = { request_id: 'req-algebra', topic: 'Lineare Algebra', language: 'de' };
    mockGetArchiveQuestions.mockResolvedValue({ ...collection, questions: QUESTIONS_ALGEBRA_MATH });
    render(<ArchivePage />, { wrapper: DataRouter });
    fireEvent.change(await screen.findByPlaceholderText(/Nach Thema oder Frageinhalt suchen/i), {
      target: { value: 'Rang' },
    });
    fireEvent.click(await screen.findByRole('button', { name: /Thema Lineare Algebra öffnen/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Bearbeiten/i }));
    expect(screen.queryByDisplayValue('Was ist ein Eigenwert?')).not.toBeInTheDocument();

    fireEvent.change(screen.getByDisplayValue('Was ist der Rang einer Matrix?'), {
      target: { value: 'Was ist eine Spur?' },
    });
    expect(screen.getByDisplayValue('Was ist eine Spur?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Speichern/i }));

    await waitFor(() => expect(updateArchiveQuestions).toHaveBeenCalledWith('req-algebra', [
      { ...QUESTIONS_ALGEBRA_MATH[0], question: 'Was ist eine Spur?' },
      QUESTIONS_ALGEBRA_MATH[1],
    ]));
  });
});

describe('ArchivePage über einen Direktlink', () => {
  it('öffnet die Sammlung aus der Adresse und führt zurück zur Liste', async () => {
    mockListCourses.mockResolvedValue([]);
    mockGetArchiveTopics.mockResolvedValue({ topics: [TOPIC_ALGEBRA_ALL] });
    mockGetArchiveQuestions.mockResolvedValue({
      request_id: 'req-algebra',
      topic: 'Lineare Algebra',
      language: 'de',
      questions: [],
    });
    const router = createMemoryRouter([{ path: '*', element: <ArchivePage /> }], {
      initialEntries: ['/archive?collection=req-algebra'],
    });
    render(<RouterProvider router={router} />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Lineare Algebra' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Zurück zur Liste' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Fragen-Archiv' })).toBeInTheDocument();
  });
});
