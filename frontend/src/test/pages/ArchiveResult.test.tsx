import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JobStatusBar } from '../../components/shared';
import type { ActiveJob } from '../../context/JobContext';
import { ArchivePage } from '../../pages/questions/ArchivePage';
import * as questionsApi from '../../services/questionsApi';
import type { ArchiveDraft } from '../../types/collectionExtension';
import type { GeneratedQuestion } from '../../types/generatedQuestion';
import { buildArchiveCollectionUrl } from '../../utils/archiveUrl';

const context = vi.hoisted(() => ({ activeJob: null as unknown, addJob: vi.fn(), dismissJob: vi.fn() }));
vi.mock('../../context/JobContext', () => ({ useJobContext: () => context }));
vi.mock('../../services/coursesApi', () => ({ listCourses: vi.fn().mockResolvedValue([]) }));
vi.mock('../../services/questionsApi');

const COLLECTION_URL = buildArchiveCollectionUrl('req-1');
const QUESTION: GeneratedQuestion = {
  id: 'q1', question: 'Bisherige Fassung', type: 'SHORT_ANSWER', difficulty: 'easy', answer: 'A', course_ids: [],
};
const DRAFT: ArchiveDraft = {
  id: 'd1', question: 'Neue Fassung', type: 'SHORT_ANSWER', difficulty: 'easy', answer: 'B', duplicate_of: null,
  target_question: QUESTION,
};
const COMPLETED_JOB: ActiveJob = {
  jobId: 'job-1', jobType: 'extend_questions', courseIds: [], status: 'completed', progress: 100,
  batchCurrent: 1, batchTotal: 1, batchRetrying: false, stageLabel: null,
  resultData: { request_id: 'req-1' }, errorMessage: null, isReconnecting: false,
};

function renderArchive(path: string): void {
  const router = createMemoryRouter(
    [
      { path: '/archive', element: <><ArchivePage /><JobStatusBar /></> },
      { path: '/courses', element: <JobStatusBar /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
}

function clickShowResult(): void {
  fireEvent.click(screen.getByRole('button', { name: /Ergebnis ansehen/ }));
}

describe('„Ergebnis ansehen“ im Fragen-Archiv', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    context.activeJob = COMPLETED_JOB;
    Element.prototype.scrollIntoView = vi.fn();
    vi.mocked(questionsApi.getArchiveTopics).mockResolvedValue({ topics: [] });
    vi.mocked(questionsApi.getArchiveQuestions).mockResolvedValue({
      request_id: 'req-1', topic: 'Datenbanken', language: 'de', questions: [QUESTION],
    });
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
      request_id: 'req-1', drafts: [DRAFT],
    });
  });

  it('öffnet den Vergleich, wenn die Sammlung schon offen ist', async () => {
    renderArchive(COLLECTION_URL);
    await screen.findByRole('button', { name: 'Vergleichen' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    clickShowResult();

    expect(await screen.findByRole('dialog')).toHaveTextContent('Neue Alternative');
  });

  it('öffnet Sammlung und Vergleich von einer anderen Seite aus', async () => {
    renderArchive('/courses');
    clickShowResult();

    expect(await screen.findByRole('dialog')).toHaveTextContent('Neue Alternative');
  });

  it('verlässt dafür die Bearbeitung', async () => {
    renderArchive(COLLECTION_URL);
    fireEvent.click(await screen.findByRole('button', { name: 'Bearbeiten' }));

    clickShowResult();

    expect(await screen.findByRole('dialog')).toHaveTextContent('Neue Alternative');
  });

  it('springt bei mehreren neuen Fragen zur Vorschau', async () => {
    vi.mocked(questionsApi.getArchiveDrafts).mockResolvedValue({
      request_id: 'req-1', drafts: [{ ...DRAFT, target_question: null }],
    });
    renderArchive(COLLECTION_URL);
    await screen.findByDisplayValue('Neue Fassung');

    clickShowResult();

    await waitFor(() => expect(screen.getByRole('region', { name: 'Vorschau neuer Fragen' })).toHaveFocus());
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('bleibt nach „Zurück zur Liste“ in der Liste', async () => {
    renderArchive(COLLECTION_URL);
    await screen.findByRole('button', { name: 'Vergleichen' });

    fireEvent.click(screen.getByRole('button', { name: 'Zurück zur Liste' }));

    expect(await screen.findByText('Noch keine Fragen gespeichert')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Zurück zur Liste' })).not.toBeInTheDocument();
  });
});
