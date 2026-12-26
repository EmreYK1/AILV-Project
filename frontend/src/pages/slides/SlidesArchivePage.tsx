// src/pages/SlidesArchivePage.tsx
// Archivseite für gespeicherte Foliendecks.

import React from 'react';
import { Link } from 'react-router-dom';
import { Presentation } from 'lucide-react';
import { SlidesDeckCard } from '../../components/slides';
import { ConfirmDialog, CourseDot, ErrorBanner } from '../../components/shared';
import { listDecks, deleteDeck } from '../../services/slidesApi';
import { getUserFriendlyMessage } from '../../error-handling/errorMappers';
import type { DeckListItem } from '../../types/slides';
import { formatDateToGerman } from '../../utils/dateUtils';
import { listCourses } from '../../services/coursesApi';
import type { Course } from '../../types/courses';
import { getCourseColors } from '../../utils/courseColor';

export const SlidesArchivePage: React.FC = () => {
  const [decks, setDecks] = React.useState<DeckListItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [deleteDeckId, setDeleteDeckId] = React.useState<string | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [courses, setCourses] = React.useState<Course[]>([]);
  const [selectedCourseIds, setSelectedCourseIds] = React.useState<string[]>([]);
  const [filterUnassigned, setFilterUnassigned] = React.useState(false);
  const [coursesError, setCoursesError] = React.useState<string | null>(null);

  React.useEffect(() => {
    async function loadDecks() {
      try {
        setIsLoading(true);
        setError(null);

        const response = await listDecks();

        setDecks(response.decks);
      } catch (err) {
        setError(getUserFriendlyMessage(err));
      } finally {
        setIsLoading(false);
      }
    }

    loadDecks();
    listCourses().then(setCourses).catch((err) => setCoursesError(getUserFriendlyMessage(err)));
  }, []);

  const courseColors = getCourseColors(courses);
  const visibleDecks = decks.filter((deck) => {
    if (filterUnassigned) return (deck.course_ids ?? []).length === 0;
    if (selectedCourseIds.length === 0) return true;
    return selectedCourseIds.some((courseId) => (deck.course_ids ?? []).includes(courseId));
  });

  const handleDeleteClick = (deckId: string) => {
    setDeleteDeckId(deckId);
  };

  const handleConfirmDelete = async () => {
    if (!deleteDeckId) return;

    try {
      setIsDeleting(true);
      await deleteDeck(deleteDeckId);
      setDecks(decks.filter((d) => d.id !== deleteDeckId));
      setDeleteDeckId(null);
    } catch (err) {
      setError(getUserFriendlyMessage(err));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCancelDelete = () => {
    setDeleteDeckId(null);
  };

  return (
    <div className="page">
      <h1 className="page-title">Folien-Archiv</h1>
      <p className="page-description">
        Ihre gespeicherten Foliendecks.
      </p>

      {isLoading && (
        <div className="archive-loading-state">
          <div className="archive-loading-spinner" aria-hidden="true"></div>
          <p>Foliendecks werden geladen...</p>
        </div>
      )}

      <ErrorBanner message={error} />
      <ErrorBanner message={coursesError} />

      {!isLoading && decks.length > 0 && <div className="archive-filter-bar" role="toolbar" aria-label="Folienarchiv nach Lehrveranstaltungen filtern">
        <span className="archive-filter-label">Lehrveranstaltung</span>
        <button type="button" className={`archive-filter-btn ${selectedCourseIds.length === 0 && !filterUnassigned ? 'archive-filter-btn--active' : ''}`} aria-pressed={selectedCourseIds.length === 0 && !filterUnassigned} onClick={() => { setSelectedCourseIds([]); setFilterUnassigned(false); }}>Alle</button>
        <button type="button" className={`archive-filter-btn ${filterUnassigned ? 'archive-filter-btn--active' : ''}`} aria-pressed={filterUnassigned} onClick={() => { setSelectedCourseIds([]); setFilterUnassigned(true); }}>Ohne LV / Allgemein</button>
        {courses.map((course) => {
          const active = selectedCourseIds.includes(course.id);
          return <button key={course.id} type="button" className={`archive-filter-btn ${active ? 'archive-filter-btn--active' : ''}`} aria-pressed={active} onClick={() => { setFilterUnassigned(false); setSelectedCourseIds((current) => active ? current.filter((id) => id !== course.id) : [...current, course.id]); }}><CourseDot color={courseColors.get(course.id)} />{course.name}</button>;
        })}
      </div>}

      {!isLoading && !error && decks.length === 0 && (
        <div className="archive-empty-state">
          <div className="archive-empty-state-icon" aria-hidden="true"><Presentation /></div>
          <p className="archive-empty-state-title">
            Noch keine Foliendecks gespeichert
          </p>
          <p className="archive-empty-state-description">
            Erstellen Sie Ihr erstes Foliendeck und speichern Sie es, dann erscheint es hier.
          </p>
          <Link to="/slides/generate" className="primary-button">Folien generieren</Link>
        </div>
      )}

      {!isLoading && !error && decks.length > 0 && (
        <div className="archive-topics-list">
          {visibleDecks.length === 0 ? <p className="archive-group-empty">Keine Foliendecks für diesen Filter gefunden.</p> : visibleDecks.map((deck) => (
            <SlidesDeckCard
              key={deck.id}
              deck={deck}
              courseNames={(deck.course_ids ?? []).map((id) => courses.find((course) => course.id === id)?.name ?? 'Unbekannte LV')}
              courseColor={courseColors.get((deck.course_ids ?? [])[0])}
              formatDate={formatDateToGerman}
              onDeleteClick={handleDeleteClick}
              deleteDisabled={isDeleting}
            />
          ))}
        </div>
      )}
      <ConfirmDialog
        isOpen={!!deleteDeckId}
        title="Foliendeck löschen"
        description="Sind Sie sicher, dass Sie dieses Foliendeck dauerhaft löschen möchten? Diese Aktion kann nicht rückgängig gemacht werden."
        confirmLabel={isDeleting ? 'Wird gelöscht …' : 'Löschen'}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
      />
    </div>
  );
};
