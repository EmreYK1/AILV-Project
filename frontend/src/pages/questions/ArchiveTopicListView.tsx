// src/pages/archive/ArchiveTopicListView.tsx
// Hauptansicht des Archivs: Suchfeld, Loading-/Empty-/Error-States und Liste der archivierten Themen.

import React from 'react';
import { ArchiveTopicCard } from '../../components/archive';
import { CourseDot, ErrorBanner } from '../../components/shared';
import { getCourseColors } from '../../utils/courseColor';
import { formatDateToGerman } from '../../utils/dateUtils';
import type { ArchiveTopic } from '../../types/api';
import type { Course } from '../../types/courses';
import { Library, Search, SearchX } from 'lucide-react';
import { Link } from 'react-router-dom';

interface ArchiveTopicListViewProps {
  topics: ArchiveTopic[];
  isLoadingTopics: boolean;
  topicsError: string | null;
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  deleteError: string | null;
  deleteSuccess: boolean;
  isDeleting: boolean;
  onTopicSelect: (requestId: string) => void;
  onRequestDelete: (requestId: string) => void;
  courses?: Course[];
  coursesError?: string | null;
  selectedCourseIds?: string[];
  filterUnassigned?: boolean;
  groupedTopics?: Record<string, ArchiveTopic[]>;
  onSelectAll?: () => void;
  onSelectUnassigned?: () => void;
  onToggleCourse?: (courseId: string) => void;
}

export const ArchiveTopicListView: React.FC<ArchiveTopicListViewProps> = ({
  topics,
  isLoadingTopics,
  topicsError,
  searchTerm,
  setSearchTerm,
  deleteError,
  deleteSuccess,
  isDeleting,
  onTopicSelect,
  onRequestDelete,
  courses = [],
  coursesError = null,
  selectedCourseIds = [],
  filterUnassigned = false,
  groupedTopics = {},
  onSelectAll,
  onSelectUnassigned,
  onToggleCourse,
}) => {
  const isAllSelected = selectedCourseIds.length === 0 && !filterUnassigned;
  const courseColors = getCourseColors(courses);
  return (
    <div className="page">
      <h1 className="page-title">Fragen-Archiv</h1>
      <p className="page-description">
        Ihre gespeicherten Fragen, sortiert nach Thema.
      </p>

      {/* Suchfeld – filtert Themen nach Titel und Frageinhalt */}
      <div className="archive-search-wrapper">
        <Search className="archive-search-icon" aria-hidden="true" />
        <input
          type="search"
          className="archive-search-input"
          placeholder="Nach Thema oder Frageinhalt suchen…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          aria-label="Archiv durchsuchen"
        />
      </div>

      {/* Filter-Auswahl: Alle, Ohne LV / Allgemein, eigene Lehrveranstaltungen */}
      <div className="archive-filter-bar" role="toolbar" aria-label="Archiv nach Lehrveranstaltungen filtern">
        <span className="archive-filter-label">Lehrveranstaltung</span>
        <button
          type="button"
          className={`archive-filter-btn ${isAllSelected ? 'archive-filter-btn--active' : ''}`}
          onClick={onSelectAll}
          aria-pressed={isAllSelected}
        >
          Alle
        </button>
        <button
          type="button"
          className={`archive-filter-btn ${filterUnassigned ? 'archive-filter-btn--active' : ''}`}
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
              className={`archive-filter-btn ${isSelected ? 'archive-filter-btn--active' : ''}`}
              onClick={() => onToggleCourse?.(course.id)}
              aria-pressed={isSelected}
            >
              <CourseDot color={courseColors.get(course.id)} />
              {course.name}
            </button>
          );
        })}
      </div>

      {/* Loading-State während Themen geladen werden */}
      {isLoadingTopics && (
        <div className="archive-loading-state">
          <div className="archive-loading-spinner" aria-hidden="true"></div>
          <p>Themen werden geladen...</p>
        </div>
      )}

      <ErrorBanner message={topicsError} />
      <ErrorBanner message={coursesError} />
      <ErrorBanner message={deleteError} />

      {deleteSuccess && (
        <div className="success-banner" role="status">
          <div className="success-banner-content">
            <strong>Gelöscht:</strong> Der Archiv-Eintrag wurde entfernt.
          </div>
        </div>
      )}

      {/* Ansicht für 'Alle' */}
      {isAllSelected && !isLoadingTopics && !topicsError && (
        <>
          {topics.length === 0 ? (
            <div className="archive-empty-state">
              {searchTerm.trim() ? (
                <>
                  <div className="archive-empty-state-icon" aria-hidden="true"><SearchX /></div>
                  <p className="archive-empty-state-title">Keine Treffer gefunden</p>
                  <p className="archive-empty-state-description">
                    Zu „{searchTerm.trim()}“ wurden keine Themen oder Fragen gefunden.
                  </p>
                </>
              ) : (
                <>
                  <div className="archive-empty-state-icon" aria-hidden="true"><Library /></div>
                  <p className="archive-empty-state-title">Noch keine Fragen gespeichert</p>
                  <p className="archive-empty-state-description">
                    Erstellen Sie Ihre ersten Fragen und speichern Sie sie, dann erscheinen sie hier.
                  </p>
                  <Link to="/generate" className="primary-button">Fragen generieren</Link>
                </>
              )}
            </div>
          ) : (
            <div className="archive-topics-list">
              {topics.map((topic) => (
                <ArchiveTopicCard
                  key={topic.request_id}
                  topic={topic}
                  onSelect={onTopicSelect}
                  formatDate={formatDateToGerman}
                  onDeleteClick={onRequestDelete}
                  deleteDisabled={isDeleting}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* Ansicht für 'Ohne LV / Allgemein' */}
      {filterUnassigned && !isLoadingTopics && !topicsError && (
        <div className="archive-group-section">
          <h2 className="archive-group-title">Allgemein</h2>
          {topics.length > 0 ? (
            <div className="archive-topics-list">
              {topics.map((topic) => (
                <ArchiveTopicCard
                  key={topic.request_id}
                  topic={topic}
                  onSelect={onTopicSelect}
                  formatDate={formatDateToGerman}
                  onDeleteClick={onRequestDelete}
                  deleteDisabled={isDeleting}
                />
              ))}
            </div>
          ) : (
            <div className="archive-group-empty">
              <p>Keine Fragen für diese LV gefunden</p>
            </div>
          )}
        </div>
      )}

      {/* Ansicht für ausgewählte Lehrveranstaltungen (gegliederte Übersicht) */}
      {selectedCourseIds.length > 0 && !isLoadingTopics && !topicsError && (
        <div className="archive-groups-container">
          {selectedCourseIds.map((cid) => {
            const course = courses.find((c) => c.id === cid);
            const courseTopics = groupedTopics[cid] ?? [];
            const courseName = course ? course.name : 'Lehrveranstaltung';
            return (
              <div key={cid} className="archive-group-section">
                <h2 className="archive-group-title">
                  <CourseDot color={courseColors.get(cid)} />
                  {courseName}
                </h2>
                {courseTopics.length > 0 ? (
                  <div className="archive-topics-list">
                    {courseTopics.map((topic) => (
                      <ArchiveTopicCard
                        key={`${cid}-${topic.request_id}`}
                        topic={topic}
                        onSelect={onTopicSelect}
                        formatDate={formatDateToGerman}
                        onDeleteClick={onRequestDelete}
                        deleteDisabled={isDeleting}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="archive-group-empty">
                    <p>Keine Fragen für diese LV gefunden</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
