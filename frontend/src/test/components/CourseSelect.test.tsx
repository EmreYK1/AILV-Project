import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CourseSelect } from '../../components/courses';
import { Modal } from '../../components/shared';
import { ApiError } from '../../error-handling/AppErrors';
import { createCourse, listCourses } from '../../services/coursesApi';

vi.mock('../../services/coursesApi');

const COURSE = { id: 'a', name: 'Algorithmen', created_at: '', question_count: 0 };
const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
const onClose = vi.fn();

function Example() {
  const [selectedIds, setSelectedIds] = useState(['a']);
  return (
    <Modal isOpen title="Dialog" onClose={onClose}>
      <form onSubmit={onSubmit}>
        <CourseSelect selectedIds={selectedIds} onChange={setSelectedIds} hint="Hinweis" />
      </form>
    </Modal>
  );
}

async function enterNewName(name: string): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole('button', { name: 'Neue Lehrveranstaltung' }));
  const input = screen.getByLabelText('Name der neuen Lehrveranstaltung');
  fireEvent.change(input, { target: { value: name } });
  return input;
}

describe('CourseSelect', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listCourses).mockResolvedValue([COURSE]);
    render(<Example />);
  });

  it('legt mit Enter eine LV an und wählt sie aus, ohne das Formular abzusenden', async () => {
    vi.mocked(createCourse).mockResolvedValue({ ...COURSE, id: 'b', name: 'Datenbanken' });

    const input = await enterNewName('  Datenbanken ');
    const wasNotPrevented = fireEvent.keyDown(input, { key: 'Enter' });

    expect(await screen.findByLabelText('Datenbanken')).toBeChecked();
    expect(screen.getByLabelText('Algorithmen')).toBeChecked();
    expect(createCourse).toHaveBeenCalledWith('Datenbanken');
    expect(wasNotPrevented).toBe(false);
    expect(screen.queryByLabelText('Name der neuen Lehrveranstaltung')).not.toBeInTheDocument();
  });

  it('behält die Eingabe, wenn es den Namen schon gibt', async () => {
    vi.mocked(createCourse).mockRejectedValue(new ApiError('exists', 409));

    const input = await enterNewName('Algorithmen');
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('mit diesem Namen gibt es bereits');
    expect(input).toHaveValue('Algorithmen');
  });

  it('verlangt einen Namen', async () => {
    await enterNewName('   ');
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Bitte geben Sie einen Namen ein.');
    expect(createCourse).not.toHaveBeenCalled();
  });

  it('schließt mit Escape nur das Eingabefeld, nicht den Dialog', async () => {
    const input = await enterNewName('Test');
    fireEvent.keyDown(input, { key: 'Escape' });

    await waitFor(() => expect(input).not.toBeInTheDocument());
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('CourseSelect mit einer inzwischen gelöschten LV', () => {
  it('zeigt sie an und lässt sie abwählen', async () => {
    vi.mocked(listCourses).mockResolvedValue([]);
    render(<Example />);

    const deleted = await screen.findByLabelText('Gelöschte Lehrveranstaltung');
    expect(deleted).toBeChecked();
    fireEvent.click(deleted);

    expect(deleted).not.toBeInTheDocument();
  });
});
