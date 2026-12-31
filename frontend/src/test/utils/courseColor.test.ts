import { describe, expect, it } from 'vitest';
import { getCourseColors } from '../../utils/courseColor';
import type { Course } from '../../types/courses';

function createCourse(id: string, day: number): Course {
  return { id, name: id, created_at: `2026-01-${String(day).padStart(2, '0')}T10:00:00Z`, question_count: 0 };
}

describe('getCourseColors', () => {
  it('vergibt unabhängig von der Reihenfolge der Liste dieselben Farben', () => {
    const a = createCourse('a', 1);
    const b = createCourse('b', 2);

    expect(getCourseColors([b, a])).toEqual(getCourseColors([a, b]));
  });

  it('behält bestehende Farben, wenn eine Lehrveranstaltung dazukommt', () => {
    const courses = [createCourse('b', 1), createCourse('c', 2)];
    const before = getCourseColors(courses);
    const after = getCourseColors([createCourse('a', 3), ...courses]);

    expect(after.get('b')).toBe(before.get('b'));
    expect(after.get('c')).toBe(before.get('c'));
  });

  it('beginnt nach der achten Farbe wieder von vorn', () => {
    const courses = Array.from({ length: 9 }, (_, index) => createCourse(`c${index}`, index + 1));
    const colors = getCourseColors(courses);

    expect(colors.get('c7')).toBe(8);
    expect(colors.get('c8')).toBe(1);
  });
});
