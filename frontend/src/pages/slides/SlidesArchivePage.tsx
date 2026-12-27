// src/pages/SlidesArchivePage.tsx
// Archivseite für gespeicherte Foliendecks.

import React from 'react';
import { Link } from 'react-router-dom';
import { Presentation } from 'lucide-react';
import { SlidesDeckCard } from '../../components/slides';
import { CourseFilterBar } from '../../components/courses';
import { ConfirmDialog, ErrorBanner, RenameDialog } from '../../components/shared';
import { listDecks, deleteDeck, renameDeck, setDeckCourses } from '../../services/slidesApi';
import { getCourseAssignmentErrorMessage, getUserFriendlyMessage } from '../../error-handling/errorMappers';
import type { DeckListItem } from '../../types/slides';
import { useAutoDismiss } from '../../hooks/shared/useAutoDismiss';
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
  const [draggedDeckId, setDraggedDeckId] = React.useState<string | null>(null);
  const [assignmentNotice, setAssignmentNotice] = React.useState<string | null>(null);
  const [assignmentError, setAssignmentError] = React.useState<string | null>(null);
  const [renameTarget, setRenameTarget] = React.useState<{ deckId: string; title: string } | null>(null);
  useAutoDismiss(assignmentNotice, () => setAssignmentNotice(null));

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

  const toggleCourse = (courseId: string) => {
    setFilterUnassigned(false);
    setSelectedCourseIds((current) =>
      current.includes(courseId) ? current.filter((id) => id !== courseId) : [...current, courseId]);
  };

  // Ergänzt die LV; bisherige Zuordnungen bleiben.
  const assignDraggedDeck = async (courseId: string) => {
    const deck = decks.find((candidate) => candidate.id === draggedDeckId);
    if (!deck) return;
    setAssignmentNotice(null);
    setAssignmentError(null);
    try {
      const { course_ids } = await setDeckCourses(deck.id, [...new Set([...(deck.course_ids ?? []), courseId])]);
      setDecks((current) => current.map((item) => (item.id === deck.id ? { ...item, course_ids } : item)));
      const courseName = courses.find((course) => course.id === courseId)?.name;
      setAssignmentNotice(`„${deck.name}“ wurde der Lehrveranstaltung „${courseName}“ zugeordnet.`);
    } catch (err) {
      console.error('Fehler beim Zuordnen des Foliendecks:', err);
      setAssignmentError(getCourseAssignmentErrorMessage(err));
    }
  };

  const handleRename = async (deckId: string, title: string) => {
    await renameDeck(deckId, title);
    setDecks((current) => current.map((deck) => (deck.id === deckId ? { ...deck, name: title } : deck)));
  };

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

      {(assignmentError || assignmentNotice) && (
        <div className="archive-notice">
          <ErrorBanner message={assignmentError} />
          {assignmentNotice && <div className="success-banner" role="status">{assignmentNotice}</div>}
        </div>
      )}

      {!isLoading && decks.length > 0 && (
        <CourseFilterBar
          label="Folienarchiv nach Lehrveranstaltungen filtern"
          courses={courses}
          selectedCourseIds={selectedCourseIds}
          filterUnassigned={filterUnassigned}
          isDropTarget={draggedDeckId !== null}
          onSelectAll={() => { setSelectedCourseIds([]); setFilterUnassigned(false); }}
          onSelectUnassigned={() => { setSelectedCourseIds([]); setFilterUnassigned(true); }}
          onToggleCourse={toggleCourse}
          onDropOnCourse={assignDraggedDeck}
        />
      )}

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
              onRenameClick={(deckId, title) => setRenameTarget({ deckId, title })}
              onDragStart={courses.length > 0 ? setDraggedDeckId : undefined}
              onDragEnd={() => setDraggedDeckId(null)}
            />
          ))}
        </div>
      )}
      {renameTarget && (
        <RenameDialog
          currentTitle={renameTarget.title}
          onSave={(title) => handleRename(renameTarget.deckId, title)}
          onClose={() => setRenameTarget(null)}
        />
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
