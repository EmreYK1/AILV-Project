// src/components/archive/CollectionCoursesDialog.tsx
// Ordnet alle Fragen einer Sammlung auf einmal Lehrveranstaltungen zu.

import React, { useEffect, useState } from 'react';
import { getArchiveQuestions } from '../../services/questionsApi';
import { getCourseAssignmentErrorMessage, getUserFriendlyMessage } from '../../error-handling/errorMappers';
import type { GeneratedQuestion } from '../../types/generatedQuestion';
import { CourseSelect } from '../courses';
import { ErrorBanner, Modal } from '../shared';

interface CollectionCoursesDialogProps {
  isOpen: boolean;
  requestId: string;
  onClose: () => void;
  onSave: (addCourseIds: string[], removeCourseIds: string[]) => Promise<void>;
}

function getCommonCourseIds(questions: GeneratedQuestion[]): string[] {
  const [first, ...others] = questions;
  return (first?.course_ids ?? []).filter((id) => others.every((question) => question.course_ids?.includes(id)));
}

export const CollectionCoursesDialog: React.FC<CollectionCoursesDialogProps> = ({
  isOpen,
  requestId,
  onClose,
  onSave,
}) => {
  const [questions, setQuestions] = useState<GeneratedQuestion[] | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Die Ansicht dahinter kann gefiltert sein, die Zuordnung gilt aber für die ganze Sammlung.
  useEffect(
    function loadWholeCollection() {
      if (!isOpen) return;
      let isCancelled = false;
      setQuestions(null);
      setError(null);
      getArchiveQuestions(requestId)
        .then((response) => {
          if (isCancelled) return;
          setQuestions(response.questions);
          setSelectedIds(getCommonCourseIds(response.questions));
        })
        .catch((loadError) => {
          if (!isCancelled) setError(getUserFriendlyMessage(loadError));
        });
      return () => {
        isCancelled = true;
      };
    },
    [isOpen, requestId]
  );

  const commonIds = getCommonCourseIds(questions ?? []);
  const hasPartialAssignments = (questions ?? []).some((question) =>
    question.course_ids?.some((id) => !commonIds.includes(id))
  );
  const addIds = selectedIds.filter((id) => !commonIds.includes(id));
  const removeIds = commonIds.filter((id) => !selectedIds.includes(id));

  async function handleSave(): Promise<void> {
    setIsSaving(true);
    setError(null);
    try {
      await onSave(addIds, removeIds);
      onClose();
    } catch (saveError) {
      setError(getCourseAssignmentErrorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      title="Ganze Sammlung zuordnen"
      onClose={onClose}
      closeOnOverlayClick={!isSaving}
      closeOnEscape={!isSaving}
      variant="result"
      labelledById="collection-courses-title"
    >
      <div className="collection-courses">
        {!questions && !error && <p className="form-helper" role="status">Zuordnung wird geladen …</p>}
        {questions && (
          <>
            <p>
              Die Auswahl gilt für {questions.length === 1 ? 'die Frage' : `alle ${questions.length} Fragen`} dieser Sammlung.
            </p>
            <CourseSelect
              selectedIds={selectedIds}
              onChange={setSelectedIds}
              hint={hasPartialAssignments
                ? 'Einzelne Fragen haben weitere Zuordnungen. Diese bleiben erhalten.'
                : 'Ohne Auswahl ist die Sammlung allgemein.'}
              disabled={isSaving}
            />
          </>
        )}
        <ErrorBanner message={error} />
      </div>
      <div className="questions-modal-actions">
        <button type="button" className="secondary-button" onClick={onClose} disabled={isSaving}>
          Abbrechen
        </button>
        <button
          type="button"
          className="primary-button"
          onClick={handleSave}
          disabled={isSaving || (addIds.length === 0 && removeIds.length === 0)}
        >
          {isSaving ? 'Wird gespeichert …' : 'Zuordnung speichern'}
        </button>
      </div>
    </Modal>
  );
};
