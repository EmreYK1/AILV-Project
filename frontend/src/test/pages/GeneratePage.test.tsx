import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../../context/AuthContext';
import { JobContextProvider } from '../../context/JobContext';
import { GeneratePage } from '../../pages/questions/GeneratePage';
import { listCourses } from '../../services/coursesApi';
import { getGenerationModels } from '../../services/generationModelsApi';
import { getJobStatus } from '../../services/jobsApi';
import type { JobStatusResponse } from '../../types/jobs';

vi.mock('../../services/coursesApi');
vi.mock('../../services/generationModelsApi');
vi.mock('../../services/jobsApi');

const EXPORT_HINT = 'Bitte speichern Sie die Änderungen vor dem Export.';

const RUNNING_JOB: JobStatusResponse = {
  job_id: 'job-1',
  job_type: 'generate_questions',
  status: 'running',
  progress: 0,
  batch_current: 1,
  batch_total: 1,
  batch_retrying: false,
  stage_label: null,
  error_message: null,
  result_data: null,
};
const FAILED_JOB: JobStatusResponse = {
  ...RUNNING_JOB,
  status: 'failed',
  error_message: 'Das Anfragelimit des KI-Anbieters ist erreicht.',
};

function renderPage() {
  render(
    <AuthProvider>
      <JobContextProvider>
        <MemoryRouter>
          <GeneratePage />
        </MemoryRouter>
      </JobContextProvider>
    </AuthProvider>
  );
}

describe('GeneratePage', () => {
  beforeEach(() => {
    const payload = btoa(JSON.stringify({ exp: Date.now() / 1000 + 3600 }));
    localStorage.setItem('authToken', `header.${payload}.signature`);
    localStorage.setItem('activeJobId', JSON.stringify({ jobId: 'job-1', jobType: 'generate_questions' }));
    vi.mocked(listCourses).mockResolvedValue([]);
    vi.mocked(getGenerationModels).mockResolvedValue({ models: [] });
    vi.mocked(getJobStatus).mockResolvedValue({
      job_id: 'job-1',
      job_type: 'generate_questions',
      status: 'completed',
      progress: 100,
      batch_current: 1,
      batch_total: 1,
      batch_retrying: false,
      stage_label: null,
      error_message: null,
      result_data: {
        request_id: 'request-1',
        questions: [
          { id: 'q1', type: 'SHORT_ANSWER', difficulty: 'easy', question: 'Was ist SQL?', answer: 'Eine Sprache' },
        ],
      },
    });
  });

  it('sperrt den Export, solange bearbeitete Fragen nicht gespeichert sind', async () => {
    renderPage();

    const questionText = await screen.findByDisplayValue('Was ist SQL?');
    expect(screen.getByRole('button', { name: 'Exportieren' })).toBeEnabled();
    expect(screen.queryByText(EXPORT_HINT)).not.toBeInTheDocument();

    fireEvent.change(questionText, { target: { value: 'Wofür steht SQL?' } });

    expect(screen.getByRole('button', { name: 'Exportieren' })).toBeDisabled();
    expect(screen.getByText(EXPORT_HINT)).toBeInTheDocument();
  });

  it('zeigt einen Fehler während der Generierung ohne Speichern und vergisst ihn beim Schließen', async () => {
    vi.mocked(getJobStatus).mockResolvedValueOnce(RUNNING_JOB).mockResolvedValue(FAILED_JOB);
    renderPage();

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/Anfragelimit/, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Fragen speichern' })).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Schließen' })[0]);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText(/Anfragelimit/)).not.toBeInTheDocument();
  });

  it('öffnet für einen früher fehlgeschlagenen Auftrag keinen Dialog', async () => {
    vi.mocked(getJobStatus).mockResolvedValue(FAILED_JOB);
    renderPage();

    await screen.findByText(/Anfragelimit/);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('springt nach dem Absenden zum ersten fehlerhaften Feld', async () => {
    localStorage.removeItem('activeJobId');
    vi.mocked(getGenerationModels).mockResolvedValue({
      models: [{ provider: 'openai', model: 'gpt-4o', available: true, reason: null }],
    });
    renderPage();
    await waitFor(() => expect(screen.getByLabelText('Modell')).toHaveValue('gpt-4o'));

    fireEvent.click(screen.getByRole('button', { name: 'Fragen generieren' }));

    await waitFor(() => expect(screen.getByLabelText(/^Thema/)).toHaveFocus());
    expect(screen.getByText('Thema muss mindestens 3 Zeichen lang sein.')).toBeInTheDocument();
  });
});
