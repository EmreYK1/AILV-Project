// src/components/courses/CourseSelect.tsx
// Auswahl eigener Lehrveranstaltungen; eine neue lässt sich direkt hier anlegen.

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useCourses } from '../../hooks/courses/useCourses';
import { getCourseErrorMessage } from '../../error-handling/errorMappers';
import {
  COURSE_NAME_MAX_LENGTH,
  normalizeCourseName,
  validateCourseName,
} from '../../validators/courseValidator';
import { ESCAPE_KEY } from '../../constants/appConstants';
import { ErrorBanner } from '../shared/ErrorBanner';

interface CourseSelectProps {
  selectedIds: string[];
  onChange: (courseIds: string[]) => void;
  hint: string;
  disabled?: boolean;
}

export const CourseSelect: React.FC<CourseSelectProps> = ({ selectedIds, onChange, hint, disabled = false }) => {
  const { courses, isLoading, loadError, reload, addCourse } = useCourses();
  const [newName, setNewName] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Eine gewählte LV kann inzwischen gelöscht sein; sie muss abwählbar bleiben, sonst scheitert das Speichern.
  const deletedCourses = selectedIds
    .filter((id) => !courses.some((course) => course.id === id))
    .map((id) => ({ id, name: 'Gelöschte Lehrveranstaltung' }));

  function toggleCourse(courseId: string): void {
    onChange(
      selectedIds.includes(courseId)
        ? selectedIds.filter((id) => id !== courseId)
        : [...selectedIds, courseId]
    );
  }

  function closeCreate(): void {
    setNewName(null);
    setCreateError(null);
  }

  async function handleCreate(): Promise<void> {
    if (newName === null || isCreating) return;
    const validationError = validateCourseName(newName);
    if (validationError) {
      setCreateError(validationError);
      return;
    }

    setIsCreating(true);
    setCreateError(null);
    try {
      const created = await addCourse(normalizeCourseName(newName));
      onChange([...selectedIds, created.id]);
      closeCreate();
    } catch (error) {
      setCreateError(getCourseErrorMessage(error));
    } finally {
      setIsCreating(false);
    }
  }

  // Die Auswahl steht selbst in einem Formular: Enter soll nur die LV anlegen,
  // Escape nur das Feld schließen und nicht den Dialog darum.
  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      void handleCreate();
    } else if (event.key === ESCAPE_KEY) {
      event.stopPropagation();
      closeCreate();
    }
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
        <div className="checkbox-group" role="group" aria-label="Lehrveranstaltungen">
          {[...courses, ...deletedCourses].map((course) => (
            <label
              key={course.id}
              className={`checkbox-label${selectedIds.includes(course.id) ? ' checkbox-label--checked' : ''}`}
            >
              <input
                type="checkbox"
                checked={selectedIds.includes(course.id)}
                onChange={() => toggleCourse(course.id)}
                disabled={disabled}
              />
              <span>{course.name}</span>
            </label>
          ))}
          {newName === null && (
            <button type="button" className="course-select-add" onClick={() => setNewName('')} disabled={disabled}>
              <Plus aria-hidden="true" />
              Neue Lehrveranstaltung
            </button>
          )}
        </div>
      )}

      {newName !== null && (
        <>
          <div className="course-select-create">
            <input
              type="text"
              className={`form-input${createError ? ' form-input--error' : ''}`}
              aria-label="Name der neuen Lehrveranstaltung"
              aria-invalid={createError !== null}
              placeholder="z. B. Datenbanksysteme"
              autoComplete="off"
              autoFocus
              maxLength={COURSE_NAME_MAX_LENGTH}
              value={newName}
              readOnly={isCreating}
              onChange={(event) => {
                setNewName(event.target.value);
                setCreateError(null);
              }}
              onKeyDown={handleKeyDown}
            />
            <button type="button" className="secondary-button" onClick={handleCreate} disabled={isCreating}>
              {isCreating ? 'Wird angelegt …' : 'Anlegen'}
            </button>
            <button type="button" className="secondary-button" onClick={closeCreate} disabled={isCreating}>
              Abbrechen
            </button>
          </div>
          {createError && <p className="form-error-message" role="alert">{createError}</p>}
        </>
      )}

      <p className="form-helper">{hint}</p>
    </div>
  );
};
