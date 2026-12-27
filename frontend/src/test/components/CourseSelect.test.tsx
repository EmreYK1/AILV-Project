import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CourseSelect } from '../../components/courses';
import { Modal } from '../../components/shared';
import { ApiError } from '../../error-handling/AppErrors';
import { createCourse, listCourses } from '../../services/coursesApi';

vi.mock('../../services/coursesApi');

const COURSE = { id: 'a', name: 'Algorithmen', created_at: '', question_count: 0 };
const COURSES = [COURSE, { ...COURSE, id: 'g', name: 'Geschichte' }, { ...COURSE, id: 'i', name: 'Informatik' }];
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

async function search(text: string): Promise<HTMLElement> {
  const input = await screen.findByRole('combobox', { name: 'Lehrveranstaltungen' });
  fireEvent.click(input);
  fireEvent.change(input, { target: { value: text } });
  return input;
}

function optionNames(): (string | null)[] {
  return screen.queryAllByRole('option').map((option) => option.textContent);
}

describe('CourseSelect', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listCourses).mockResolvedValue(COURSES);
    render(<Example />);
  });

  it('zeigt zugeklappt nur die gewählten LVs', async () => {
    expect(await screen.findByRole('button', { name: 'Algorithmen entfernen' })).toBeInTheDocument();
    expect(screen.queryByText('Geschichte')).not.toBeInTheDocument();
  });

  it('filtert beim Tippen und übernimmt den ersten Treffer mit Enter', async () => {
    const input = await search('GES');
    expect(optionNames()).toEqual(['Geschichte', '„GES“ neu anlegen']);

    const wasNotPrevented = fireEvent.keyDown(input, { key: 'Enter' });

    expect(wasNotPrevented).toBe(false);
    expect(screen.getByRole('button', { name: 'Geschichte entfernen' })).toBeInTheDocument();
    expect(input).toHaveValue('');
    expect(createCourse).not.toHaveBeenCalled();
  });

  it('wählt mehrere LVs nacheinander aus und wieder ab, ohne die Liste zu schließen', async () => {
    await search('');
    fireEvent.click(screen.getByRole('option', { name: 'Geschichte' }));
    fireEvent.click(screen.getByRole('option', { name: 'Informatik' }));
    fireEvent.click(screen.getByRole('option', { name: 'Algorithmen' }));

    const selected = screen.getAllByRole('option', { selected: true }).map((option) => option.textContent);
    expect(selected).toEqual(['Geschichte', 'Informatik']);
  });

  it('lässt sich mit den Pfeiltasten bedienen', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const input = await search('');
    fireEvent.keyDown(input, { key: 'ArrowUp' });

    expect(input).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Informatik' }).id);
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.getByRole('button', { name: 'Informatik entfernen' })).toBeInTheDocument();
  });

  it('entfernt eine LV über ihren Knopf', async () => {
    const remove = await screen.findByRole('button', { name: 'Algorithmen entfernen' });
    fireEvent.click(remove);

    expect(remove).not.toBeInTheDocument();
  });

  it('legt mit Enter eine LV an und wählt sie aus, ohne das Formular abzusenden', async () => {
    vi.mocked(createCourse).mockResolvedValue({ ...COURSE, id: 'b', name: 'Datenbanken' });

    const input = await search('  Datenbanken ');
    const wasNotPrevented = fireEvent.keyDown(input, { key: 'Enter' });

    expect(await screen.findByRole('button', { name: 'Datenbanken entfernen' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Algorithmen entfernen' })).toBeInTheDocument();
    expect(createCourse).toHaveBeenCalledWith('Datenbanken');
    expect(wasNotPrevented).toBe(false);
    await waitFor(() => expect(input).toHaveValue(''));
  });

  it('behält die Eingabe, wenn das Anlegen fehlschlägt', async () => {
    vi.mocked(createCourse).mockRejectedValue(new ApiError('exists', 409));

    const input = await search('Datenbanken');
    fireEvent.click(screen.getByRole('option', { name: '„Datenbanken“ neu anlegen' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('mit diesem Namen gibt es bereits');
    expect(input).toHaveValue('Datenbanken');
  });

  it.each(['   ', 'algorithmen'])('bietet für „%s“ kein Anlegen an', async (text) => {
    const input = await search(text);

    expect(screen.queryByRole('option', { name: /neu anlegen/ })).not.toBeInTheDocument();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(createCourse).not.toHaveBeenCalled();
  });

  it('schließt mit Escape zuerst nur die Liste, nicht den Dialog', async () => {
    const input = await search('Test');
    fireEvent.keyDown(input, { key: 'Escape' });

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('schließt die Liste, wenn der Fokus das Feld verlässt', async () => {
    const input = await search('Test');
    fireEvent.blur(input, { relatedTarget: screen.getByRole('button', { name: 'Modal schließen' }) });

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveValue('');
  });
});

describe('CourseSelect mit einer inzwischen gelöschten LV', () => {
  it('zeigt sie an und lässt sie abwählen', async () => {
    vi.mocked(listCourses).mockResolvedValue([]);
    render(<Example />);

    const remove = await screen.findByRole('button', { name: 'Gelöschte Lehrveranstaltung entfernen' });
    fireEvent.click(remove);

    expect(remove).not.toBeInTheDocument();
  });
});
