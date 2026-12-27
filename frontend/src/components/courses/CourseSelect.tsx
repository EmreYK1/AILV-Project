// src/components/courses/CourseSelect.tsx
// Auswahl eigener Lehrveranstaltungen; eine neue lässt sich direkt hier anlegen.

import React from 'react';
import { useCourses } from '../../hooks/courses/useCourses';
import { ErrorBanner } from '../shared/ErrorBanner';
import { CoursePicker } from './CoursePicker';

interface CourseSelectProps {
  selectedIds: string[];
  onChange: (courseIds: string[]) => void;
  hint: string;
  disabled?: boolean;
}

export const CourseSelect: React.FC<CourseSelectProps> = ({ selectedIds, onChange, hint, disabled = false }) => {
  const { courses, isLoading, loadError, reload, addCourse } = useCourses();

  function toggleCourse(courseId: string): void {
    onChange(
      selectedIds.includes(courseId)
        ? selectedIds.filter((id) => id !== courseId)
        : [...selectedIds, courseId]
    );
  }

  async function createCourse(name: string): Promise<void> {
    const created = await addCourse(name);
    onChange([...selectedIds, created.id]);
  }

  return (
    <div className="form-row course-select">
      <p className="form-label">Lehrveranstaltungen (optional)</p>
      <p className="sr-only" aria-live="polite">
        {selectedIds.length === 0
          ? 'Aktuelle Auswahl: Keine LV / Allgemein'
          : `Aktuelle Auswahl: ${selectedIds.length} Lehrveranstaltung(en)`}
      </p>

      {isLoading && <p className="form-helper" role="status">Lehrveranstaltungen werden geladen …</p>}
      {loadError && (
        <>
          <ErrorBanner message={loadError} />
          <button type="button" className="secondary-button" onClick={() => reload()} disabled={disabled}>
            Erneut laden
          </button>
        </>
      )}

      {!isLoading && !loadError && (
        <CoursePicker
          courses={courses}
          selectedIds={selectedIds}
          onToggle={toggleCourse}
          onCreate={createCourse}
          disabled={disabled}
        />
      )}

      <p className="form-helper">{hint}</p>
    </div>
  );
};
