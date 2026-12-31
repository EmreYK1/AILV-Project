import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CourseFilterBar } from '../../components/courses';

const COURSES = Array.from({ length: 12 }, (_, index) => ({
  id: `c${index + 1}`, name: `LV ${index + 1}`, created_at: '', question_count: 0,
}));

function renderBar(props: Partial<React.ComponentProps<typeof CourseFilterBar>> = {}) {
  render(
    <CourseFilterBar
      label="Filter"
      courses={COURSES}
      selectedCourseIds={[]}
      filterUnassigned={false}
      isDropTarget={false}
      onDropOnCourse={vi.fn()}
      {...props}
    />
  );
}

const courseNames = () => screen.getAllByRole('button', { name: /^LV \d+$/ }).map((button) => button.textContent);

describe('CourseFilterBar', () => {
  it('zeigt bei wenigen LVs alle ohne Umschalter', () => {
    renderBar({ courses: COURSES.slice(0, 8) });

    expect(courseNames()).toHaveLength(8);
    expect(screen.queryByRole('button', { name: /anzeigen/ })).not.toBeInTheDocument();
  });

  it('sortiert die LVs nach Namen', () => {
    renderBar({ courses: [COURSES[2], COURSES[0], COURSES[1]] });

    expect(courseNames()).toEqual(['LV 1', 'LV 2', 'LV 3']);
  });

  it('klappt viele LVs ein und auf Klick aus', () => {
    renderBar();
    expect(courseNames()).toHaveLength(8);

    fireEvent.click(screen.getByRole('button', { name: '4 weitere anzeigen' }));
    expect(courseNames()).toHaveLength(12);

    fireEvent.click(screen.getByRole('button', { name: 'Weniger anzeigen' }));
    expect(courseNames()).toHaveLength(8);
  });

  it('lässt eine gewählte LV auch eingeklappt sichtbar', () => {
    renderBar({ selectedCourseIds: ['c11'] });

    expect(screen.getByRole('button', { name: 'LV 11' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '3 weitere anzeigen' })).toBeInTheDocument();
  });

  it('macht beim Ziehen auch eingeklappte LVs zum Ablageziel', () => {
    const onDropOnCourse = vi.fn();
    renderBar({ isDropTarget: true, onDropOnCourse });

    fireEvent.drop(screen.getByRole('button', { name: 'LV 12' }));

    expect(onDropOnCourse).toHaveBeenCalledWith('c12');
  });
});
