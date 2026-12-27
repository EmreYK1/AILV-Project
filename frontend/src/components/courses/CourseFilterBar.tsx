// src/components/courses/CourseFilterBar.tsx
// LV-Filter der Archive. Beim Ziehen eines Eintrags sind die LVs zugleich die Ablageziele.

import React, { useState } from 'react';
import type { Course } from '../../types/courses';
import { sortCoursesByName } from '../../hooks/courses/useCourses';
import { getCourseColors } from '../../utils/courseColor';
import { CourseDot } from '../shared';

// Am Bildschirm sind das etwa zwei Zeilen, weitere LVs erscheinen auf Klick oder beim Ziehen.
const VISIBLE_COURSE_COUNT = 8;

interface CourseFilterBarProps {
  label: string;
  courses: Course[];
  selectedCourseIds: string[];
  filterUnassigned: boolean;
  isDropTarget: boolean;
  onSelectAll?: () => void;
  onSelectUnassigned?: () => void;
  onToggleCourse?: (courseId: string) => void;
  onDropOnCourse: (courseId: string) => void;
}

export const CourseFilterBar: React.FC<CourseFilterBarProps> = ({
  label,
  courses,
  selectedCourseIds,
  filterUnassigned,
  isDropTarget,
  onSelectAll,
  onSelectUnassigned,
  onToggleCourse,
  onDropOnCourse,
}) => {
  const [hoveredCourseId, setHoveredCourseId] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const courseColors = getCourseColors(courses);
  const sortedCourses = sortCoursesByName(courses);
  const hiddenCourses = isExpanded
    ? []
    : sortedCourses.slice(VISIBLE_COURSE_COUNT).filter((course) => !selectedCourseIds.includes(course.id));
  const visibleCourses = sortedCourses.filter((course) => !hiddenCourses.includes(course));
  const isAllSelected = selectedCourseIds.length === 0 && !filterUnassigned;

  function getClassName(isActive: boolean, courseId?: string): string {
    const classNames = ['archive-filter-btn'];
    if (isActive) classNames.push('archive-filter-btn--active');
    if (isDropTarget && courseId) classNames.push('archive-filter-btn--drop');
    if (isDropTarget && courseId && courseId === hoveredCourseId) classNames.push('archive-filter-btn--drop-over');
    return classNames.join(' ');
  }

  function handleDragOver(event: React.DragEvent, courseId: string): void {
    if (!isDropTarget) return;
    event.preventDefault();
    setHoveredCourseId(courseId);
  }

  function handleDrop(event: React.DragEvent, courseId: string): void {
    if (!isDropTarget) return;
    event.preventDefault();
    setHoveredCourseId(null);
    onDropOnCourse(courseId);
  }

  function renderCourse(course: Course): React.ReactElement {
    const isSelected = selectedCourseIds.includes(course.id);
    return (
      <button
        key={course.id}
        type="button"
        className={getClassName(isSelected, course.id)}
        onClick={() => onToggleCourse?.(course.id)}
        aria-pressed={isSelected}
        onDragOver={(event) => handleDragOver(event, course.id)}
        onDragLeave={() => setHoveredCourseId(null)}
        onDrop={(event) => handleDrop(event, course.id)}
      >
        <CourseDot color={courseColors.get(course.id)} />
        {course.name}
      </button>
    );
  }

  return (
    <div
      className={`archive-filter-bar${isDropTarget ? ' archive-filter-bar--drop' : ''}`}
      role="toolbar"
      aria-label={label}
    >
      <span className="archive-filter-label">Lehrveranstaltung</span>
      <button type="button" className={getClassName(isAllSelected)} onClick={onSelectAll} aria-pressed={isAllSelected}>
        Alle
      </button>
      <button
        type="button"
        className={getClassName(filterUnassigned)}
        onClick={onSelectUnassigned}
        aria-pressed={filterUnassigned}
      >
        Ohne LV / Allgemein
      </button>
      {visibleCourses.map(renderCourse)}
      {(hiddenCourses.length > 0 || isExpanded) && (
        <button
          type="button"
          className="archive-filter-reset"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {isExpanded ? 'Weniger anzeigen' : `${hiddenCourses.length} weitere anzeigen`}
        </button>
      )}
      {/* Liegt über der Liste: Rutscht die gezogene Zeile weg, bricht der Browser das Ziehen ab. */}
      {isDropTarget && hiddenCourses.length > 0 && (
        <div className="archive-filter-more">{hiddenCourses.map(renderCourse)}</div>
      )}
    </div>
  );
};
