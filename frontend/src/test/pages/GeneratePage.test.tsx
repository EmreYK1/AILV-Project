import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../../context/AuthContext';
import { JobContextProvider } from '../../context/JobContext';
import { GeneratePage } from '../../pages/questions/GeneratePage';
import { listCourses } from '../../services/coursesApi';
import { getGenerationModels } from '../../services/generationModelsApi';
import { getJobStatus } from '../../services/jobsApi';

vi.mock('../../services/coursesApi');
vi.mock('../../services/generationModelsApi');
vi.mock('../../services/jobsApi');

const EXPORT_HINT = 'Bitte speichern Sie die Änderungen vor dem Export.';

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
