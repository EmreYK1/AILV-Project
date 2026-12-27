// src/components/courses/CoursePicker.tsx
// Suchfeld mit Auswahlliste für Lehrveranstaltungen. Dauerhaft sichtbar sind nur die gewählten.

import React, { useId, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, X } from 'lucide-react';
import type { Course } from '../../types/courses';
import { sortCoursesByName } from '../../hooks/courses/useCourses';
import { getCourseErrorMessage } from '../../error-handling/errorMappers';
import { COURSE_NAME_MAX_LENGTH, normalizeCourseName } from '../../validators/courseValidator';
import { ESCAPE_KEY } from '../../constants/appConstants';
import { getCourseColors } from '../../utils/courseColor';
import { CourseDot } from '../shared';

interface CoursePickerProps {
  courses: Course[];
  selectedIds: string[];
  onToggle: (courseId: string) => void;
  onCreate?: (name: string) => Promise<void>; // ohne Angabe lässt sich keine neue LV anlegen
  disabled?: boolean;
}

const NO_OPTION = -1;

function toSearchText(name: string): string {
  return normalizeCourseName(name).toLocaleLowerCase('de');
}

export const CoursePicker: React.FC<CoursePickerProps> = ({
  courses,
  selectedIds,
  onToggle,
  onCreate,
  disabled = false,
}) => {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(NO_OPTION);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const isLocked = disabled || isCreating;
  const courseColors = getCourseColors(courses);
  const searchText = toSearchText(query);
  const matches = sortCoursesByName(courses).filter((course) => toSearchText(course.name).includes(searchText));
  const canCreate =
    onCreate !== undefined && searchText !== '' && !courses.some((course) => toSearchText(course.name) === searchText);
  const optionCount = matches.length + (canCreate ? 1 : 0);

  function search(text: string): void {
    setQuery(text);
    setCreateError(null);
    // Beim Suchen ist der erste Treffer vorgemerkt, damit Enter ihn übernimmt.
    setActiveIndex(text.trim() ? 0 : NO_OPTION);
  }

  function close(): void {
    setIsOpen(false);
    search('');
  }

  function toggleCourse(courseId: string): void {
    if (isLocked) return;
    onToggle(courseId);
    if (query) search('');
  }

  function removeCourse(courseId: string): void {
    onToggle(courseId);
    inputRef.current?.focus();
  }

  async function createCourse(): Promise<void> {
    if (!onCreate || isLocked) return;
    setIsCreating(true);
    setCreateError(null);
    try {
      await onCreate(normalizeCourseName(query));
      search('');
    } catch (error) {
      setCreateError(getCourseErrorMessage(error));
    } finally {
      setIsCreating(false);
    }
  }

  function moveActiveOption(step: number): void {
    if (optionCount === 0) return;
    const start = activeIndex === NO_OPTION && step < 0 ? 0 : activeIndex;
    const next = (start + step + optionCount) % optionCount;
    setActiveIndex(next);
    listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' });
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (isOpen) moveActiveOption(event.key === 'ArrowDown' ? 1 : -1);
      else setIsOpen(true);
    } else if (event.key === 'Enter') {
      // Enter soll das Formular darum nicht absenden.
      event.preventDefault();
      if (!isOpen) setIsOpen(true);
      else if (activeIndex >= 0 && activeIndex < matches.length) toggleCourse(matches[activeIndex].id);
      else if (canCreate && activeIndex === matches.length) void createCourse();
    } else if (event.key === ESCAPE_KEY && isOpen) {
      // Escape schließt nur die Liste, nicht den Dialog darum.
      event.stopPropagation();
      close();
    }
  }

  function handleBlur(event: React.FocusEvent<HTMLDivElement>): void {
    if (!isCreating && !event.currentTarget.contains(event.relatedTarget)) close();
  }

  function getOptionId(index: number): string {
    return `${listId}-${index}`;
  }

  function getOptionClass(index: number): string {
    return `course-picker-option${index === activeIndex ? ' course-picker-option--active' : ''}`;
  }

  return (
    <div className="course-picker" onBlur={handleBlur}>
      <div className={`course-picker-field${disabled ? ' course-picker-field--disabled' : ''}`}>
        {selectedIds.map((id) => {
          // Eine gewählte LV kann inzwischen gelöscht sein; sie muss abwählbar bleiben, sonst scheitert das Speichern.
          const name = courses.find((course) => course.id === id)?.name ?? 'Gelöschte Lehrveranstaltung';
          return (
            <span key={id} className="course-picker-chip">
              <CourseDot color={courseColors.get(id)} />
              <span className="course-picker-name">{name}</span>
              <button type="button" aria-label={`${name} entfernen`} onClick={() => removeCourse(id)} disabled={isLocked}>
                <X aria-hidden="true" />
              </button>
            </span>
          );
        })}
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          className="course-picker-input"
          aria-label="Lehrveranstaltungen"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={isOpen ? listId : undefined}
          aria-activedescendant={isOpen && activeIndex !== NO_OPTION ? getOptionId(activeIndex) : undefined}
          placeholder={onCreate ? 'Suchen oder neu anlegen …' : 'Suchen …'}
          autoComplete="off"
          maxLength={COURSE_NAME_MAX_LENGTH}
          value={query}
          readOnly={isCreating}
          disabled={disabled}
          onClick={() => setIsOpen(true)}
          onChange={(event) => {
            search(event.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />
        <button
          type="button"
          className="course-picker-toggle"
          tabIndex={-1}
          aria-label={isOpen ? 'Liste schließen' : 'Liste öffnen'}
          onClick={() => {
            inputRef.current?.focus();
            if (isOpen) close();
            else setIsOpen(true);
          }}
          disabled={isLocked}
        >
          <ChevronDown aria-hidden="true" />
        </button>
      </div>

      {isOpen && (
        // Der Fokus bleibt beim Klicken im Suchfeld, sonst ginge die Liste zu.
        <div className="course-picker-popup" onMouseDown={(event) => event.preventDefault()}>
          <ul ref={listRef} id={listId} role="listbox" aria-label="Lehrveranstaltungen" aria-multiselectable="true">
            {matches.map((course, index) => (
              <li
                key={course.id}
                id={getOptionId(index)}
                role="option"
                aria-selected={selectedIds.includes(course.id)}
                className={getOptionClass(index)}
                onClick={() => toggleCourse(course.id)}
              >
                <CourseDot color={courseColors.get(course.id)} />
                <span className="course-picker-name">{course.name}</span>
                {selectedIds.includes(course.id) && <Check aria-hidden="true" />}
              </li>
            ))}
            {canCreate && (
              <li
                id={getOptionId(matches.length)}
                role="option"
                aria-selected={false}
                className={`${getOptionClass(matches.length)} course-picker-option--create`}
                onClick={() => void createCourse()}
              >
                <Plus aria-hidden="true" />
                <span className="course-picker-name">
                  {isCreating ? 'Wird angelegt …' : `„${normalizeCourseName(query)}“ neu anlegen`}
                </span>
              </li>
            )}
          </ul>
          {optionCount === 0 && (
            <p className="course-picker-empty">
              {searchText ? 'Keine Lehrveranstaltung gefunden.' : 'Noch keine Lehrveranstaltungen. Tippen Sie einen Namen ein.'}
            </p>
          )}
        </div>
      )}
      {createError && <p className="form-error-message" role="alert">{createError}</p>}
    </div>
  );
};
