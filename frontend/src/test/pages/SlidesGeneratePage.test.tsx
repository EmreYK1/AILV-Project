import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { toggleCourse } from '../coursePicker';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../../components/routing';
import { SlidesGeneratePage } from '../../pages/slides/SlidesGeneratePage';
import { JobContextProvider } from '../../context/JobContext';
import type { SlidesGenerateResponse } from '../../types/slides';
import type { GenerationModel } from '../../services/generationModelsApi';
import { ApiError } from '../../error-handling/AppErrors';

const mockUseAuth = vi.fn();
const mockGenerateSlides = vi.hoisted(() => vi.fn());
const mockGetGenerationModels = vi.hoisted(() => vi.fn());
const mockFinalizeSlides = vi.hoisted(() => vi.fn());
const mockExportApi = vi.hoisted(() => ({ exportJobAsPptx: vi.fn(), exportArchiveAsPptx: vi.fn() }));

vi.mock('../../services/generationModelsApi', () => ({
  getGenerationModels: mockGetGenerationModels,
}));

const MODELS_ALL_AVAILABLE: GenerationModel[] = [
  { provider: 'openai', model: 'gpt-4o', available: true, reason: null },
  { provider: 'ollama', model: 'qwen3:8b', available: true, reason: null },
];

const MODELS_OLLAMA_DOWN: GenerationModel[] = [
  { provider: 'openai', model: 'gpt-4o', available: true, reason: null },
  {
    provider: 'ollama',
    model: 'qwen3:8b',
    available: false,
    reason: 'Ollama ist nicht erreichbar.',
  },
];

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('../../services/slidesApi', () => ({
  generateSlides: mockGenerateSlides,
  finalizeSlides: mockFinalizeSlides,
}));

vi.mock('../../services/exportApi', () => mockExportApi);

vi.mock('../../services/coursesApi', () => ({
  listCourses: vi.fn().mockResolvedValue([
    { id: 'course-a', name: 'Algorithmen', created_at: '', question_count: 0 },
  ]),
}));

vi.mock('../../services/jobsApi', () => ({
  getJobStatus: vi.fn(),
  cancelJob: vi.fn(),
}));

const mockFirstResponse: SlidesGenerateResponse = {
  status: 'completed',
  request_id: 'request-1',
  slides: [
    {
      position: 1,
      slide_type: 'title',
      title: 'Erste Vorschau',
      bullets: ['Erster Punkt'],
      examples: [],
    },
  ],
};

const mockSecondResponse: SlidesGenerateResponse = {
  status: 'completed',
  request_id: 'request-2',
  slides: [
    {
      position: 1,
      slide_type: 'title',
      title: 'Neue Vorschau',
      bullets: ['Neuer Punkt'],
      examples: [],
    },
  ],
};

type MockJob = {
  jobId: string;
  jobType: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: number;
  batchCurrent: number;
  batchTotal: number;
  batchRetrying: boolean;
  stageLabel: string | null;
  resultData: unknown | null;
  errorMessage: string | null;
};

const jobControls = vi.hoisted(() => {
  let setActiveJob: ((job: MockJob | null) => void) | null = null;
  let currentJob: MockJob | null = null;

  return {
    register(setter: (job: MockJob | null) => void) {
      setActiveJob = setter;
    },
    getJob() {
      return currentJob;
    },
    updateJob(patch: Partial<MockJob>) {
      if (!currentJob) {
        return;
      }
      currentJob = { ...currentJob, ...patch };
      setActiveJob?.(currentJob);
    },
    reset() {
      currentJob = null;
      setActiveJob?.(null);
    },
    createPending(jobId: string, jobType: string): MockJob {
      currentJob = {
        jobId,
        jobType,
        status: 'pending',
        progress: 0,
        batchCurrent: 0,
        batchTotal: 1,
        batchRetrying: false,
        stageLabel: null,
        resultData: null,
        errorMessage: null,
      };
      return currentJob;
    },
    clearCurrent() {
      currentJob = null;
    },
  };
});

vi.mock('../../context/JobContext', async () => {
  const ReactLib = await vi.importActual<typeof import('react')>('react');
  const MockJobContext = ReactLib.createContext<unknown>(null);

  function MockJobContextProvider({ children }: { children: React.ReactNode }) {
    const [activeJob, setActiveJob] = ReactLib.useState<MockJob | null>(null);

    // Sofort registrieren, damit Tests den Job-State synchron fortschreiben koennen.
    jobControls.register((job: MockJob | null) => {
      setActiveJob(job);
    });

    const addJob = (jobId: string, jobType: string) => {
      const pending = jobControls.createPending(jobId, jobType);
      setActiveJob(pending);
    };

    const dismissJob = () => {
      jobControls.clearCurrent();
      setActiveJob(null);
    };

    return ReactLib.createElement(
      MockJobContext.Provider,
      { value: { activeJob, addJob, dismissJob } },
      children,
    );
  }

  return {
    JobContextProvider: MockJobContextProvider,
    useJobContext: () => ReactLib.useContext(MockJobContext),
  };
});

function renderSlidesGeneratePage(): void {
  render(
    <MemoryRouter initialEntries={['/slides/generate']}>
      <Routes>
        <Route
          path="/slides/generate"
          element={
            <ProtectedRoute>
              <JobContextProvider>
                <SlidesGeneratePage />
              </JobContextProvider>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<div>Login Seite</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function waitForModels(): Promise<void> {
  // Die KI-Auswahl lädt die Modelle asynchron; vorher ist "Folien generieren" gesperrt.
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Folien generieren' })).toBeEnabled(),
  );
}

function fillRequiredFields(): void {
  fireEvent.change(screen.getByLabelText(/Thema/), {
    target: { value: 'Neuronale Netze' },
  });
  fireEvent.change(screen.getByLabelText(/Anzahl Folien/), {
    target: { value: '5' },
  });
}

function loginAsUser(): void {
  mockUseAuth.mockReturnValue({
    token: 'jwt-token',
    isAuthenticated: true,
    login: vi.fn(),
    logout: vi.fn(),
  });
}

async function startGeneration(jobId = 'job-1'): Promise<void> {
  mockGenerateSlides.mockResolvedValueOnce({ job_id: jobId, status: 'pending' });
  fillRequiredFields();
  await waitForModels();
  fireEvent.click(screen.getByRole('button', { name: 'Folien generieren' }));
  // Warten bis der Job im Context registriert und der Skeleton sichtbar ist
  expect(await screen.findByText(/Generierung läuft/)).toBeInTheDocument();
}

async function completeJob(resultData: SlidesGenerateResponse): Promise<void> {
  await act(async () => {
    jobControls.updateJob({
      status: 'completed',
      progress: 100,
      stageLabel: 'Generierung abgeschlossen',
      resultData,
      errorMessage: null,
    });
  });
}

describe('SlidesGeneratePage – Routing', () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
    mockGenerateSlides.mockReset();
    mockGetGenerationModels.mockReset();
    mockGetGenerationModels.mockResolvedValue({ models: MODELS_ALL_AVAILABLE });
    jobControls.reset();
  });

  it('leitet nicht eingeloggte Nutzer von /slides/generate auf /login um', () => {
    mockUseAuth.mockReturnValue({
      token: null,
      isAuthenticated: false,
      login: vi.fn(),
      logout: vi.fn(),
    });

    renderSlidesGeneratePage();

    expect(screen.getByText('Login Seite')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Folien generieren' })).not.toBeInTheDocument();
  });

  it('zeigt die Seite mit Formular fuer eingeloggte Nutzer', () => {
    loginAsUser();
    renderSlidesGeneratePage();

    expect(screen.getByRole('heading', { name: 'Folien generieren' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Thema/)).toBeInTheDocument();
  });
});

describe('SlidesGeneratePage – Generierung und Jobs', () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
    mockGenerateSlides.mockReset();
    mockGetGenerationModels.mockReset();
    mockGetGenerationModels.mockResolvedValue({ models: MODELS_ALL_AVAILABLE });
    jobControls.reset();
    loginAsUser();
  });

  it('startet die Foliengenerierung und zeigt den Ladezustand', async () => {
    renderSlidesGeneratePage();
    await startGeneration('job-1');

    expect(await screen.findByText(/Generierung läuft/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generierung abbrechen' })).toBeInTheDocument();
  });

  it('zeigt Fortschritt und Stage-Label waehrend der Job laeuft', async () => {
    renderSlidesGeneratePage();
    await startGeneration('job-progress');

    await act(async () => {
      jobControls.updateJob({
        status: 'running',
        progress: 66,
        stageLabel: 'Folien werden aufgebaut',
      });
    });

    expect(await screen.findByText(/Folien werden aufgebaut/)).toBeInTheDocument();
    expect(screen.getByText('66%')).toBeInTheDocument();
  });

  it('zeigt nach erfolgreichem Jobabschluss die generierten Folien', async () => {
    renderSlidesGeneratePage();
    await startGeneration('job-1');
    await completeJob(mockFirstResponse);

    expect(await screen.findByRole('heading', { name: 'Erste Vorschau' })).toBeInTheDocument();
    expect(screen.queryByText(/Generierung läuft/)).not.toBeInTheDocument();
  });

  it('zeigt eine sichtbare Fehlermeldung bei fehlgeschlagenem Job', async () => {
    renderSlidesGeneratePage();
    await startGeneration('job-failed');

    await act(async () => {
      jobControls.updateJob({
        status: 'failed',
        progress: 15,
        errorMessage: 'Folien-Generierung fehlgeschlagen',
        resultData: null,
      });
    });

    // Fehler erscheint sowohl im Formular als auch im Modal (gleiche submitError-Quelle).
    const alerts = await screen.findAllByRole('alert');
    expect(alerts.length).toBeGreaterThanOrEqual(1);
    expect(alerts[0]).toHaveTextContent(/Folien-Generierung fehlgeschlagen/);
    expect(screen.queryByText(/Generierung läuft/)).not.toBeInTheDocument();

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Modal schließen' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText(/Folien-Generierung fehlgeschlagen/)).not.toBeInTheDocument();
    expect(jobControls.getJob()).toBeNull();
  });

  it('öffnet für einen früher fehlgeschlagenen Auftrag keinen Dialog', async () => {
    renderSlidesGeneratePage();
    await waitForModels();

    await act(async () => {
      jobControls.createPending('job-alt', 'generate_slides');
      jobControls.updateJob({ status: 'failed', errorMessage: 'Folien-Generierung fehlgeschlagen' });
    });

    expect(screen.getByText(/Folien-Generierung fehlgeschlagen/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('generiert mit denselben Eingaben neu und zeigt waehrenddessen den Ladezustand', async () => {
    let resolveSecondResponse: (response: { job_id: string; status: string }) => void = () => {};
    const pendingSecondResponse = new Promise<{ job_id: string; status: string }>((resolve) => {
      resolveSecondResponse = resolve;
    });

    mockGenerateSlides
      .mockResolvedValueOnce({ job_id: 'job-1', status: 'pending' })
      .mockReturnValueOnce(pendingSecondResponse);

    renderSlidesGeneratePage();
    fillRequiredFields();
    await waitForModels();
    fireEvent.click(screen.getByRole('button', { name: 'Folien generieren' }));
    expect(await screen.findByText(/Generierung läuft/)).toBeInTheDocument();
    await completeJob(mockFirstResponse);
    expect(await screen.findByRole('heading', { name: 'Erste Vorschau' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Neu generieren' }));
    expect(await screen.findByText(/Generierung läuft/)).toBeInTheDocument();
    expect(mockGenerateSlides).toHaveBeenLastCalledWith({
      topic: 'Neuronale Netze',
      slideCount: 5,
      language: 'de',
      contentMode: 'bullets',
      provider: 'openai',
      model: 'gpt-4o',
    });

    await act(async () => {
      resolveSecondResponse({ job_id: 'job-2', status: 'pending' });
    });
    expect(await screen.findByText(/Generierung läuft/)).toBeInTheDocument();
    await completeJob(mockSecondResponse);

    expect(await screen.findByRole('heading', { name: 'Neue Vorschau' })).toBeInTheDocument();
  });

  it('schlägt die im Formular gewählte LV beim Speichern vor', async () => {
    renderSlidesGeneratePage();
    await toggleCourse('Algorithmen');
    await startGeneration('job-1');
    await completeJob(mockFirstResponse);

    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    const dialog = screen.getByRole('dialog', { name: 'Folien speichern' });
    expect(await within(dialog).findByRole('button', { name: 'Algorithmen entfernen' })).toBeInTheDocument();
  });

  it('zeigt nach Schliessen des Modals das Formular mit den alten Werten', async () => {
    renderSlidesGeneratePage();
    await startGeneration('job-1');
    await completeJob(mockFirstResponse);
    expect(await screen.findByRole('heading', { name: 'Erste Vorschau' })).toBeInTheDocument();

    const closeBtn = document.querySelector('.questions-modal-close');
    expect(closeBtn).not.toBeNull();
    fireEvent.click(closeBtn!);

    expect(screen.getByLabelText(/Thema/)).toHaveValue('Neuronale Netze');
    expect(screen.getByLabelText(/Anzahl Folien/)).toHaveValue('5');
    expect(screen.queryByRole('heading', { name: 'Erste Vorschau' })).not.toBeInTheDocument();
  });
});

describe('SlidesGeneratePage – Bearbeiten, Speichern und Exportieren', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    mockGetGenerationModels.mockResolvedValue({ models: MODELS_ALL_AVAILABLE });
    jobControls.reset();
    loginAsUser();
    renderSlidesGeneratePage();
    await startGeneration('job-1');
    await completeJob(mockFirstResponse);
  });

  function editTitle(title: string): void {
    fireEvent.click(screen.getByRole('button', { name: 'Folien bearbeiten' }));
    fireEvent.change(screen.getByDisplayValue('Erste Vorschau'), { target: { value: title } });
  }

  async function openSaveDialog(): Promise<HTMLElement> {
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    const dialog = screen.getByRole('dialog', { name: 'Folien speichern' });
    await toggleCourse('Algorithmen', dialog);
    fireEvent.change(within(dialog).getByLabelText('Name des Folien-Decks'), {
      target: { value: 'Mein Deck' },
    });
    return dialog;
  }

  async function exportPptx(): Promise<void> {
    fireEvent.click(screen.getByRole('button', { name: 'Exportieren' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Als PPTX exportieren' }));
    await waitFor(() => expect(screen.queryByRole('menuitem')).not.toBeInTheDocument());
  }

  it('speichert die bearbeiteten Folien und exportiert danach das gespeicherte Deck', async () => {
    mockFinalizeSlides.mockResolvedValue({ deck_id: 'deck-1', saved_slides_count: 1 });
    editTitle('Bearbeitet');
    expect(screen.getByRole('button', { name: 'Exportieren' })).toBeDisabled();
    expect(screen.getByText('Bitte speichern Sie die Änderungen vor dem Export.')).toBeInTheDocument();

    const dialog = await openSaveDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));

    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(mockFinalizeSlides).toHaveBeenCalledWith({
      request_id: 'request-1',
      name: 'Mein Deck',
      course_ids: ['course-a'],
      slides: [{ ...mockFirstResponse.slides[0], title: 'Bearbeitet' }],
    });
    expect(screen.getByRole('heading', { name: 'Bearbeitet' })).toBeInTheDocument();
    await exportPptx();
    expect(mockExportApi.exportArchiveAsPptx).toHaveBeenCalledWith('deck-1');
  });

  it('behält Dialog, Eingaben und Änderungen, wenn das Speichern fehlschlägt', async () => {
    mockFinalizeSlides.mockRejectedValue(new ApiError('Course not found', 404));
    editTitle('Bearbeitet');

    const dialog = await openSaveDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Eine ausgewählte LV wurde gelöscht');
    expect(within(dialog).getByLabelText('Name des Folien-Decks')).toHaveValue('Mein Deck');
    expect(within(dialog).getByRole('button', { name: 'Algorithmen entfernen' })).toBeInTheDocument();
    expect(screen.getByDisplayValue('Bearbeitet')).toBeInTheDocument();
  });

  it('schlägt ohne eingegebenes Thema den Titel der ersten Folie als Namen vor', async () => {
    fireEvent.change(screen.getByLabelText(/^Thema/), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(await screen.findByLabelText('Name des Folien-Decks')).toHaveValue(mockFirstResponse.slides[0].title);
  });

  it('exportiert ohne Änderungen das Ergebnis des Jobs', async () => {
    await exportPptx();
    expect(mockExportApi.exportJobAsPptx).toHaveBeenCalledWith('job-1');
  });
});

describe('SlidesGeneratePage – Inhaltsmodus', () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
    mockGenerateSlides.mockReset();
    mockGetGenerationModels.mockReset();
    mockGetGenerationModels.mockResolvedValue({ models: MODELS_ALL_AVAILABLE });
    jobControls.reset();
    loginAsUser();
  });

  it('wählt Stichpunkte vor und sendet bullets', async () => {
    renderSlidesGeneratePage();

    expect(screen.getByLabelText('Inhaltsmodus')).toHaveDisplayValue('Stichpunkte');
    await startGeneration();

    expect(mockGenerateSlides).toHaveBeenCalledWith(
      expect.objectContaining({ contentMode: 'bullets' }),
    );
  });

  it('sendet freetext, wenn Freitext ausgewählt ist', async () => {
    renderSlidesGeneratePage();

    const select = screen.getByLabelText('Inhaltsmodus');
    fireEvent.change(select, { target: { value: 'freetext' } });
    expect(select).toHaveDisplayValue('Freitext');
    await startGeneration();

    expect(mockGenerateSlides).toHaveBeenCalledWith(
      expect.objectContaining({ contentMode: 'freetext' }),
    );
  });
});

describe('SlidesGeneratePage – KI-Auswahl (SCRUM-71)', () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
    mockGenerateSlides.mockReset();
    mockGetGenerationModels.mockReset();
    jobControls.reset();
    loginAsUser();
  });

  it('zeigt Anbieter und Modelle vom Backend und wählt OpenAI vor', async () => {
    mockGetGenerationModels.mockResolvedValue({ models: MODELS_ALL_AVAILABLE });
    renderSlidesGeneratePage();

    const provider = await screen.findByLabelText('KI-Anbieter');
    await waitFor(() => expect(provider).toHaveValue('openai'));
    expect(screen.getByLabelText('Modell')).toHaveValue('gpt-4o');
    expect(screen.getByRole('option', { name: 'Ollama (lokal)' })).toBeInTheDocument();
    expect(screen.getByText('OpenAI · gpt-4o')).toBeInTheDocument();
  });

  it('nennt bei einem Gemini-Modell Google als Anbieter', async () => {
    mockGetGenerationModels.mockResolvedValue({
      models: [{ provider: 'openai', model: 'gemini-3.5-flash-lite', available: true, reason: null }],
    });
    renderSlidesGeneratePage();

    expect(await screen.findByText('Google · gemini-3.5-flash-lite')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Google' })).toHaveValue('openai');
  });

  it('sendet Ollama und das gewählte Modell an die API', async () => {
    mockGetGenerationModels.mockResolvedValue({ models: MODELS_ALL_AVAILABLE });
    mockGenerateSlides.mockResolvedValueOnce({ job_id: 'job-ollama', status: 'pending' });
    renderSlidesGeneratePage();
    await waitForModels();

    fireEvent.change(screen.getByLabelText('KI-Anbieter'), { target: { value: 'ollama' } });
    expect(screen.getByLabelText('Modell')).toHaveValue('qwen3:8b');
    expect(screen.getByText(/Ollama muss während der Generierung laufen/)).toBeInTheDocument();

    fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Folien generieren' }));

    await waitFor(() => expect(mockGenerateSlides).toHaveBeenCalledTimes(1));
    expect(mockGenerateSlides).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'ollama', model: 'qwen3:8b' }),
    );
  });

  it('sperrt die Generierung, wenn Ollama nicht läuft, und nennt den Grund', async () => {
    mockGetGenerationModels.mockResolvedValue({ models: MODELS_OLLAMA_DOWN });
    renderSlidesGeneratePage();
    await waitForModels();

    fireEvent.change(screen.getByLabelText('KI-Anbieter'), { target: { value: 'ollama' } });
    fillRequiredFields();

    expect(screen.getByLabelText('Modell')).toBeDisabled();
    expect(screen.getAllByText(/Ollama ist nicht erreichbar/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: 'Folien generieren' })).toBeDisabled();
    expect(mockGenerateSlides).not.toHaveBeenCalled();
  });

  it('prüft die Verfügbarkeit erneut und übernimmt ein wieder erreichbares Ollama', async () => {
    mockGetGenerationModels
      .mockResolvedValueOnce({ models: MODELS_OLLAMA_DOWN })
      .mockResolvedValueOnce({ models: MODELS_ALL_AVAILABLE });
    renderSlidesGeneratePage();
    await waitForModels();

    fireEvent.change(screen.getByLabelText('KI-Anbieter'), { target: { value: 'ollama' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verfügbarkeit erneut prüfen' }));

    await waitFor(() => expect(screen.getByLabelText('Modell')).toHaveValue('qwen3:8b'));
    expect(screen.getByLabelText('KI-Anbieter')).toHaveValue('ollama');
    expect(mockGetGenerationModels).toHaveBeenCalledTimes(2);
  });

  it('lässt die KI-Auswahl offen und zeigt die Warnung weiter an, wenn Ollama beim erneuten Prüfen offline bleibt', async () => {
    mockGetGenerationModels.mockResolvedValue({ models: MODELS_OLLAMA_DOWN });
    renderSlidesGeneratePage();
    await waitForModels();

    fireEvent.change(screen.getByLabelText('KI-Anbieter'), { target: { value: 'ollama' } });
    const details = screen.getByLabelText('KI-Anbieter').closest('details');
    expect(details).toHaveAttribute('open');
    expect(screen.getByRole('alert')).toHaveTextContent('Ollama ist nicht erreichbar.');

    fireEvent.click(screen.getByRole('button', { name: 'Verfügbarkeit erneut prüfen' }));
    await waitFor(() => expect(mockGetGenerationModels).toHaveBeenCalledTimes(2));

    expect(details).toHaveAttribute('open');
    expect(screen.getByRole('alert')).toHaveTextContent('Ollama ist nicht erreichbar.');
    fillRequiredFields();
    expect(screen.getByRole('button', { name: 'Folien generieren' })).toBeDisabled();
  });

  it('zeigt einen Fehler, wenn die Modelle nicht geladen werden können', async () => {
    mockGetGenerationModels.mockRejectedValue(new Error('offline'));
    renderSlidesGeneratePage();

    expect(
      await screen.findByText(/KI-Anbieter konnten nicht geladen werden/),
    ).toBeInTheDocument();
    fillRequiredFields();
    expect(screen.getByRole('button', { name: 'Folien generieren' })).toBeDisabled();
  });

  it('zeigt die Meldung des Backends, wenn das Modell nicht freigegeben ist', async () => {
    mockGetGenerationModels.mockResolvedValue({ models: MODELS_ALL_AVAILABLE });
    mockGenerateSlides.mockRejectedValueOnce(
      new ApiError('Dieses Modell ist auf diesem Server nicht freigegeben.', 422, 'API_ERROR'),
    );
    renderSlidesGeneratePage();
    fillRequiredFields();
    await waitForModels();

    fireEvent.click(screen.getByRole('button', { name: 'Folien generieren' }));

    expect(
      await screen.findByText('Dieses Modell ist auf diesem Server nicht freigegeben.'),
    ).toBeInTheDocument();
  });
});
