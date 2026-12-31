import type { Course } from '../types/courses';

const COURSE_COLOR_COUNT = 8;

// Nach Anlagedatum statt nach Listenposition: So behält eine LV ihre Farbe, wenn neue dazukommen
// oder eine Liste anders sortiert ist.
export function getCourseColors(courses: Course[]): Map<string, number> {
  const byCreation = [...courses].sort(
    (a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)
  );
  return new Map(byCreation.map((course, index) => [course.id, (index % COURSE_COLOR_COUNT) + 1]));
}
