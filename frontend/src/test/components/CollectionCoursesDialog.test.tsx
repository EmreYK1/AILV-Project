import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionCoursesDialog } from '../../components/archive';
import { ApiError } from '../../error-handling/AppErrors';
import { listCourses } from '../../services/coursesApi';
import { getArchiveQuestions } from '../../services/questionsApi';
import type { GeneratedQuestion } from '../../types/generatedQuestion';

vi.mock('../../services/coursesApi');
vi.mock('../../services/questionsApi');

function question(id: string, courseIds: string[]): GeneratedQuestion {
  return { id, type: 'SHORT_ANSWER', difficulty: 'easy', question: id, answer: 'x', course_ids: courseIds };
}

const onClose = vi.fn();
const onSave = vi.fn();

describe('CollectionCoursesDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    onSave.mockResolvedValue(undefined);
    vi.mocked(listCourses).mockResolvedValue(
      ['Alle', 'Einzelne', 'Neu'].map((name) => ({ id: name, name, created_at: '', question_count: 0 }))
    );
    vi.mocked(getArchiveQuestions).mockResolvedValue({
      request_id: 'r', topic: 'Thema', language: 'de',
      questions: [question('1', ['Alle', 'Einzelne']), question('2', ['Alle'])],
    });
    render(<CollectionCoursesDialog isOpen requestId="r" onClose={onClose} onSave={onSave} />);
  });

  it('übergibt nur die Änderungen und schließt danach', async () => {
    expect(await screen.findByLabelText('Alle')).toBeChecked();
    expect(screen.getByLabelText('Einzelne')).not.toBeChecked();
    expect(screen.getByText(/Diese bleiben erhalten/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zuordnung speichern' })).toBeDisabled();

    fireEvent.click(screen.getByLabelText('Alle'));
    fireEvent.click(screen.getByLabelText('Neu'));
    fireEvent.click(screen.getByRole('button', { name: 'Zuordnung speichern' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onSave).toHaveBeenCalledWith(['Neu'], ['Alle']);
  });

  it('bleibt bei einem Fehler mit der Auswahl offen', async () => {
    onSave.mockRejectedValue(new ApiError('Course not found', 404));

    fireEvent.click(await screen.findByLabelText('Neu'));
    fireEvent.click(screen.getByRole('button', { name: 'Zuordnung speichern' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Eine ausgewählte LV wurde gelöscht');
    expect(screen.getByLabelText('Neu')).toBeChecked();
    expect(onClose).not.toHaveBeenCalled();
  });
});
