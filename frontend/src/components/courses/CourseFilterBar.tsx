// src/components/courses/CourseFilterBar.tsx
// LV-Filter der Archive. Beim Ziehen eines Eintrags sind die LVs zugleich die Ablageziele.

import React, { useState } from 'react';
import type { Course } from '../../types/courses';
import { getCourseColors } from '../../utils/courseColor';
import { CourseDot } from '../shared';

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
  const courseColors = getCourseColors(courses);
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
      {courses.map((course) => {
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
      })}
    </div>
  );
};
