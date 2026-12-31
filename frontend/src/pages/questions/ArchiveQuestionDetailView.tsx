// src/pages/archive/ArchiveQuestionDetailView.tsx
// Detail-Ansicht eines archivierten Themas: Liste der Fragen mit Edit-/Save-/Delete-Aktionen.

import React from 'react';
import { CoursePicker } from '../../components/courses';
import { QuestionSelectionBar, QuestionsList } from '../../components/generate';
import { ConfirmDialog, ErrorBanner, ExportDropdownButton, SourceDocumentButton } from '../../components/shared';
import type { GeneratedQuestion, QuestionDifficulty } from '../../types/generatedQuestion';
import type { QuestionType } from '../../types/generate';
import type { Course } from '../../types/courses';
import type { Alternative } from '../../types/collectionExtension';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getCourseAssignmentErrorMessage } from '../../error-handling/errorMappers';
import { ArrowLeft, Check, ClipboardList, GraduationCap, Pencil, Trash2, X } from 'lucide-react';
import {
  AlternativesPreview,
  CollectionCoursesDialog,
  DraftPreview,
  EditQuestionDialog,
  ExtendCollectionDialog,
  QuestionFilterBar,
  RegenerateQuestionsDialog,
  filterQuestionsByTypeAndDifficulty,
} from '../../components/archive';
import { useJobContext } from '../../context/JobContext';
import { useCollectionExtension } from '../../hooks/questions/useCollectionExtension';
import { useQuestionSelection } from '../../hooks/questions/useQuestionSelection';

interface ArchiveQuestionDetailViewProps {
  selectedRequestId: string;
  selectedTopic: string | null;
  documentName?: string | null;
  archivedQuestions: GeneratedQuestion[];
  isLoadingQuestions: boolean;
  questionsError: string | null;
  saveError: string | null;
  deleteError: string | null;
  assignmentNotice?: string | null;
  courses: Course[];
  onSaveQuestionCourses: (questionId: string, courseIds: string[]) => Promise<void>;
  onSaveCollectionCourses: (addCourseIds: string[], removeCourseIds: string[]) => Promise<void>;
  saveSuccess: boolean;
  isEditMode: boolean;
  editableQuestions: GeneratedQuestion[];
  isSaving: boolean;
  isDeleting: boolean;
  onBackToList: () => void;
  onStartEdit: () => void;
  onArchivedQuestionChange: (q: GeneratedQuestion) => void;
  onCancelEdit: () => void;
  onSaveArchivedQuestions: () => void | Promise<void>;
  onSaveQuestion: (question: GeneratedQuestion) => Promise<void>;
  onReloadCollection?: () => void | Promise<void>;
  onDeleteQuestions: (questionIds: string[]) => Promise<boolean>;
  // „Ergebnis ansehen“ öffnet den Vergleich oder springt zur Vorschau
  isResultOpen: boolean;
  onResultOpenChange: (isOpen: boolean) => void;
  onRequestDelete: (requestId: string) => void;
  onRequestRename?: (requestId: string, title: string) => void;
  activeFilterName?: string | null;
}

interface QuestionCourseAssignmentProps {
  question: GeneratedQuestion;
  courses?: Course[];
  onSave?: (questionId: string, courseIds: string[]) => Promise<void>;
}

const QuestionCourseAssignment: React.FC<QuestionCourseAssignmentProps> = ({ question, courses = [], onSave }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draftIds, setDraftIds] = useState<string[]>(question.course_ids ?? []);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (!isEditing) setDraftIds(question.course_ids ?? []);
  }, [question.course_ids, isEditing]);

  const assignedIds = question.course_ids ?? [];
  const assignedNames = assignedIds.map((id) => courses.find((course) => course.id === id)?.name ?? 'Unbekannte LV');

  const toggleCourse = (courseId: string) => {
    setDraftIds((current) => current.includes(courseId)
        ? current.filter((id) => id !== courseId)
        : [...current, courseId]);
  };

  const save = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await onSave?.(question.id, draftIds);
      setIsEditing(false);
    } catch (saveError) {
      setError(getCourseAssignmentErrorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  };

  return (
      <section
          className={`archive-question-courses${isEditing ? ' archive-question-courses--editing' : ''}`}
          aria-label={`LV-Zuordnung für Frage ${question.id}`}
      >
        <div className="archive-question-courses-current">
          <strong>Zugeordnet:</strong>{' '}
          {assignedIds.length > 0
              ? assignedNames.map((name, index) => (
                  <span key={`${assignedIds[index]}-${index}`} className="archive-course-chip">{name}</span>
              ))
              : <span className="archive-course-chip archive-course-chip--general">Allgemein</span>}
        </div>
        {!isEditing ? (
            <button type="button" className="secondary-button archive-question-courses-edit" onClick={() => { setDraftIds(question.course_ids ?? []); setError(null); setIsEditing(true); }}>
              LV-Zuordnung ändern
            </button>
        ) : (
            <div className="archive-question-courses-editor">
              <fieldset disabled={isSaving}>
                <legend>Lehrveranstaltungen auswählen</legend>
                {courses.length === 0
                    ? <p>Keine eigenen LVs vorhanden.</p>
                    : <CoursePicker courses={courses} selectedIds={draftIds} onToggle={toggleCourse} disabled={isSaving} />}
              </fieldset>
              <p className="archive-question-courses-hint">Keine Auswahl = Allgemein (alle Zuordnungen entfernen).</p>
              {error && <div className="error-banner" role="alert">{error}</div>}
              <div className="archive-question-courses-actions">
                <button type="button" className="primary-button" onClick={save} disabled={isSaving}>
                  {isSaving ? 'Wird gespeichert…' : 'Speichern'}
                </button>
                <button type="button" className="secondary-button" onClick={() => { setDraftIds(question.course_ids ?? []); setError(null); setIsEditing(false); }} disabled={isSaving}>
                  Abbrechen
                </button>
              </div>
            </div>
        )}
      </section>
  );
};

export const ArchiveQuestionDetailView: React.FC<ArchiveQuestionDetailViewProps> = ({
                                                                                      selectedRequestId,
                                                                                      selectedTopic,
                                                                                      documentName,
                                                                                      archivedQuestions,
                                                                                      isLoadingQuestions,
                                                                                      questionsError,
                                                                                      saveError,
                                                                                      deleteError,
                                                                                      assignmentNotice,
                                                                                      courses = [],
                                                                                      onSaveQuestionCourses = async () => {},
                                                                                      onSaveCollectionCourses,
                                                                                      saveSuccess,
                                                                                      isEditMode,
                                                                                      editableQuestions,
                                                                                      isSaving,
                                                                                      isDeleting,
                                                                                      onBackToList,
                                                                                      onStartEdit,
                                                                                      onArchivedQuestionChange,
                                                                                      onCancelEdit,
                                                                                      onSaveArchivedQuestions,
                                                                                      onSaveQuestion,
                                                                                      onReloadCollection,
                                                                                      onDeleteQuestions,
                                                                                      onRequestDelete,
                                                                                      onRequestRename,
                                                                                      isResultOpen,
                                                                                      onResultOpenChange,
                                                                                      activeFilterName,
                                                                                    }) => {
  const { activeJob } = useJobContext();
  const [isExtendDialogOpen, setIsExtendDialogOpen] = useState(false);
  const [isCoursesDialogOpen, setIsCoursesDialogOpen] = useState(false);
  const [questionIdToEdit, setQuestionIdToEdit] = useState<string | null>(null);
  // Fragen, für die gerade der Dialog zum Neu-Generieren oder Löschen offen ist
  const [idsToRegenerate, setIdsToRegenerate] = useState<string[]>([]);
  const [idsToDelete, setIdsToDelete] = useState<string[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState<QuestionDifficulty[]>([]);
  const hasActiveJob = activeJob?.status === 'pending' || activeJob?.status === 'running';

  const {
    isStarting: isStartingExtension,
    error: extensionError,
    drafts,
    unrevisedCount,
    selectedDraftIds,
    selectedCourseIds: draftCourseIds,
    isLoadingDrafts,
    isSubmittingDrafts,
    draftsError,
    extensionJobError,
    loadDrafts,
    toggleDraftSelection,
    updateDraft,
    toggleCourseSelection: toggleDraftCourseSelection,
    acceptSelectedDrafts,
    replaceQuestions,
    addAlternative,
    discardDrafts,
    detachDrafts,
    regenerateQuestions,
    resetError: resetExtensionError,
  } = useCollectionExtension(selectedRequestId);

  const alternatives = useMemo(
    () => drafts.flatMap((draft): Alternative[] => {
      const target = draft.target_question;
      if (!target) return [];
      // Seit dem Laden der Entwürfe kann die Frage bearbeitet worden sein.
      return [{ draft, question: archivedQuestions.find((question) => question.id === target.id) ?? target }];
    }),
    [drafts, archivedQuestions],
  );
  const hasAlternatives = alternatives.length > 0;

  const previewRef = useRef<HTMLElement>(null);
  useEffect(
    function jumpToPreview() {
      if (!isResultOpen || isEditMode || isLoadingDrafts || hasAlternatives || !previewRef.current) return;
      previewRef.current.scrollIntoView();
      previewRef.current.focus({ preventScroll: true });
      onResultOpenChange(false);
    },
    [isResultOpen, isEditMode, isLoadingDrafts, hasAlternatives, drafts, onResultOpenChange]
  );

  async function decideOnAlternatives(count: number, decision: Promise<boolean>): Promise<void> {
    if (await decision && count === alternatives.length) onResultOpenChange(false);
  }

  const archivedQuestionsRef = useRef(archivedQuestions);
  archivedQuestionsRef.current = archivedQuestions;

  // Offene Entwürfe beim Öffnen der Sammlung sowie nach Abschluss eines Erweiterungsjobs laden.
  useEffect(() => {
    void loadDrafts(archivedQuestionsRef.current);
  }, [selectedRequestId, loadDrafts]);

  useEffect(() => {
    if (activeJob?.jobType === 'extend_questions' && activeJob.status === 'completed') {
      void loadDrafts(archivedQuestionsRef.current);
    }
  }, [activeJob?.jobId, activeJob?.jobType, activeJob?.status, loadDrafts]);

  const visibleQuestions = useMemo(() => {
    const filtered = filterQuestionsByTypeAndDifficulty(archivedQuestions, selectedTypes, selectedDifficulties);
    if (!isEditMode) return filtered;
    // Die gespeicherte Fassung entscheidet, damit eine Frage beim Bearbeiten nicht verschwindet.
    const visibleIds = new Set(filtered.map((question) => question.id));
    return editableQuestions.filter((question) => visibleIds.has(question.id));
  }, [isEditMode, archivedQuestions, editableQuestions, selectedTypes, selectedDifficulties]);
  const { selectedIds, toggleQuestion, toggleAll, clearSelection } = useQuestionSelection(visibleQuestions);

  const openRegenerateDialog = useCallback((questionIds: string[]) => {
    resetExtensionError();
    setIdsToRegenerate(questionIds);
  }, [resetExtensionError]);
  const regenerateSingle = useCallback((questionId: string) => openRegenerateDialog([questionId]), [openRegenerateDialog]);
  const deleteSingle = useCallback((questionId: string) => setIdsToDelete([questionId]), []);
  const renderCourseAssignment = useCallback(
    (question: GeneratedQuestion) => (
      <QuestionCourseAssignment question={question} courses={courses} onSave={onSaveQuestionCourses} />
    ),
    [courses, onSaveQuestionCourses],
  );

  async function submitRegeneration(instruction: string): Promise<void> {
    if (!await regenerateQuestions(idsToRegenerate, instruction)) return;
    setIdsToRegenerate([]);
    clearSelection();
  }

  async function confirmDeleteQuestions(): Promise<void> {
    if (await onDeleteQuestions(idsToDelete)) detachDrafts(idsToDelete);
    setIdsToDelete([]);
  }

  const deleteDescription = [
    idsToDelete.length === 1
      ? 'Diese Frage wird unwiderruflich gelöscht.'
      : `${idsToDelete.length} Fragen werden unwiderruflich gelöscht.`,
    ...(idsToDelete.length === archivedQuestions.length
      ? ['Enthält die Sammlung danach keine Fragen mehr, wird sie ebenfalls gelöscht.']
      : []),
  ].join(' ');
  const questionToEdit = archivedQuestions.find((question) => question.id === questionIdToEdit);
  const hasTypeOrDifficultyFilter = selectedTypes.length > 0 || selectedDifficulties.length > 0;

  return (
      <div className="page result-colors">
        <ExtendCollectionDialog
            isOpen={isExtendDialogOpen}
            requestId={selectedRequestId}
            onClose={() => setIsExtendDialogOpen(false)}
        />
        <CollectionCoursesDialog
            isOpen={isCoursesDialogOpen}
            requestId={selectedRequestId}
            onClose={() => setIsCoursesDialogOpen(false)}
            onSave={onSaveCollectionCourses}
        />
        {questionToEdit && (
            <EditQuestionDialog
                question={questionToEdit}
                onSave={onSaveQuestion}
                onClose={() => setQuestionIdToEdit(null)}
            />
        )}
        <RegenerateQuestionsDialog
            isOpen={idsToRegenerate.length > 0}
            questionCount={idsToRegenerate.length}
            hasOpenDrafts={drafts.length > 0}
            isStarting={isStartingExtension}
            error={extensionError}
            onSubmit={submitRegeneration}
            onClose={() => setIdsToRegenerate([])}
        />
        <ConfirmDialog
            isOpen={idsToDelete.length > 0}
            title={idsToDelete.length === 1 ? 'Frage löschen' : 'Fragen löschen'}
            description={deleteDescription}
            confirmLabel="Endgültig löschen"
            isLoading={isDeleting}
            onConfirm={confirmDeleteQuestions}
            onCancel={() => setIdsToDelete([])}
        />
        <button
            type="button"
            className="back-link"
            onClick={onBackToList}
            disabled={isLoadingQuestions || isSaving || isDeleting}
        >
          <ArrowLeft aria-hidden="true" />
          Zurück zur Liste
        </button>

        {/* Titel mit dem Namen des ausgewählten Themas */}
        <div className="page-title-row">
          <h1 className="page-title">
            {selectedTopic || 'Wird geladen …'}
          </h1>
          {selectedTopic && onRequestRename && (
              <button
                  type="button"
                  className="icon-button"
                  aria-label="Titel ändern"
                  title="Titel ändern"
                  onClick={() => onRequestRename(selectedRequestId, selectedTopic)}
              >
                <Pencil aria-hidden="true" />
              </button>
          )}
        </div>

        {documentName && <SourceDocumentButton requestId={selectedRequestId} name={documentName} />}

        {activeFilterName && (
            <div className="archive-active-filter-badge" data-testid="archive-active-filter">
              <span>Filter aktiv: {activeFilterName}</span>
            </div>
        )}

        {/* Loading-State während Fragen geladen werden */}
        {isLoadingQuestions && (
            <div className="archive-loading-state">
              <div className="archive-loading-spinner" aria-hidden="true"></div>
              <p>Fragen werden geladen …</p>
            </div>
        )}

        <ErrorBanner message={questionsError} />
        <ErrorBanner message={saveError} />
        <ErrorBanner message={deleteError} />
        <ErrorBanner message={extensionError} />
        <ErrorBanner message={extensionJobError} />
        {assignmentNotice && <div className="success-banner archive-notice" role="status">{assignmentNotice}</div>}
        {saveSuccess && (
            <div className="success-banner archive-notice" role="status">
              <div className="success-banner-content">
                <strong>Gespeichert:</strong> Die Fragen wurden erfolgreich aktualisiert.
              </div>
            </div>
        )}

        {/* Übernehmen lädt die Sammlung neu und würde laufende Änderungen verwerfen. */}
        {!isEditMode && hasAlternatives && (
          <AlternativesPreview
            alternatives={alternatives}
            unrevisedCount={unrevisedCount}
            isComparisonOpen={isResultOpen}
            isSubmitting={isSubmittingDrafts}
            error={draftsError}
            onComparisonOpenChange={onResultOpenChange}
            onDraftChange={updateDraft}
            onReplace={(chosen) => decideOnAlternatives(chosen.length, replaceQuestions(chosen, onReloadCollection))}
            onAdd={(chosen) => decideOnAlternatives(1, addAlternative(chosen, onReloadCollection))}
            onDiscard={(chosen) => decideOnAlternatives(
              chosen.length, discardDrafts(chosen.map((alternative) => alternative.draft), onReloadCollection),
            )}
          />
        )}
        {!isEditMode && !hasAlternatives && (
          <DraftPreview
            sectionRef={previewRef}
            drafts={drafts}
            selectedDraftIds={selectedDraftIds}
            selectedCourseIds={draftCourseIds}
            courses={courses}
            isLoading={isLoadingDrafts}
            isSubmitting={isSubmittingDrafts}
            error={draftsError}
            onToggleDraft={toggleDraftSelection}
            onDraftChange={updateDraft}
            onToggleCourse={toggleDraftCourseSelection}
            onAccept={() => acceptSelectedDrafts(onReloadCollection)}
            onDiscard={() => discardDrafts(drafts, onReloadCollection)}
          />
        )}

        {/* Empty-State wenn keine Fragen gefunden wurden */}
        {!isLoadingQuestions && !questionsError && archivedQuestions.length === 0 && (
            <div className="archive-empty-state">
              <div className="archive-empty-state-icon" aria-hidden="true">
                <ClipboardList />
              </div>
              <p className="archive-empty-state-title">Keine Fragen gefunden</p>
              <p className="archive-empty-state-description">
                {activeFilterName
                    ? `Für den aktiven Filter (${activeFilterName}) wurden zu diesem Thema keine archivierten Fragen gefunden.`
                    : 'Zu diesem Thema wurden keine archivierten Fragen gefunden.'}
              </p>
            </div>
        )}

        {/* Liste aller archivierten Fragen */}
        {!isLoadingQuestions && !questionsError && archivedQuestions.length > 0 && (
            <>
              {/* Aktionsleiste: Edit-Button oder Save/Cancel-Buttons */}
              {!isEditMode && (
                  <div className="archive-action-bar">
                    <button
                        type="button"
                        className="primary-button"
                        onClick={onStartEdit}
                        disabled={isLoadingQuestions || isSaving || isDeleting}
                    >
                      <Pencil aria-hidden="true" />
                      Bearbeiten
                    </button>
                    <button
                        type="button"
                        className="secondary-button"
                        onClick={() => setIsExtendDialogOpen(true)}
                        disabled={isLoadingQuestions || isSaving || isDeleting || hasActiveJob}
                        title={hasActiveJob ? 'Es läuft bereits ein Job.' : undefined}
                    >
                      Weitere Fragen generieren
                    </button>
                    <button
                        type="button"
                        className="secondary-button"
                        onClick={() => setIsCoursesDialogOpen(true)}
                        disabled={isLoadingQuestions || isSaving || isDeleting}
                    >
                      <GraduationCap aria-hidden="true" />
                      Sammlung zuordnen
                    </button>
                    <ExportDropdownButton
                        jobId={selectedRequestId}
                        mode="archive"
                        disabled={isLoadingQuestions || isSaving || isDeleting}
                    />
                    <button
                        type="button"
                        className="secondary-button danger-text-button"
                        onClick={() => onRequestDelete(selectedRequestId)}
                        disabled={isLoadingQuestions || isSaving || isDeleting}
                        aria-label="Archiv-Eintrag löschen"
                    >
                      <Trash2 aria-hidden="true" />
                      Löschen
                    </button>
                  </div>
              )}

              {isEditMode && (
                  <div className="archive-action-bar archive-action-bar--edit">
                    <button
                        type="button"
                        className="primary-button"
                        onClick={onSaveArchivedQuestions}
                        disabled={isSaving || editableQuestions.length === 0 || isDeleting}
                    >
                      {isSaving ? (
                          <>
                            <span className="archive-btn-spinner" aria-hidden="true" />
                            Wird gespeichert…
                          </>
                      ) : (
                          <>
                            <Check aria-hidden="true" />
                            Speichern
                          </>
                      )}
                    </button>
                    <button
                        type="button"
                        className="secondary-button"
                        onClick={onCancelEdit}
                        disabled={isSaving || isDeleting}
                    >
                      <X aria-hidden="true" />
                      Abbrechen
                    </button>
                  </div>
              )}

              {/* Nur Anzeige filtern – Speichern nutzt weiter die vollständige editableQuestions-Liste. */}
              <QuestionFilterBar
                  selectedTypes={selectedTypes}
                  selectedDifficulties={selectedDifficulties}
                  onTypesChange={setSelectedTypes}
                  onDifficultiesChange={setSelectedDifficulties}
                  visibleCount={visibleQuestions.length}
                  totalCount={archivedQuestions.length}
              />

              {!isEditMode && visibleQuestions.length > 0 && (
                  <QuestionSelectionBar
                      selectedCount={selectedIds.length}
                      totalCount={visibleQuestions.length}
                      onToggleAll={toggleAll}
                      onDelete={() => setIdsToDelete(selectedIds)}
                      onRegenerate={() => openRegenerateDialog(selectedIds)}
                      isDisabled={isLoadingQuestions || isSaving || isDeleting}
                      isRegenerateDisabled={hasActiveJob}
                  />
              )}

              {visibleQuestions.length === 0 ? (
                  <div className="archive-empty-state" data-testid="question-filter-empty">
                    <div className="archive-empty-state-icon" aria-hidden="true">
                      <ClipboardList />
                    </div>
                    <p className="archive-empty-state-title">Keine Fragen für diesen Filter</p>
                    <p className="archive-empty-state-description">
                      {hasTypeOrDifficultyFilter
                          ? 'Für die gewählte Kombination aus Fragetyp und Schwierigkeit gibt es keine Treffer.'
                          : 'Zu diesem Thema wurden keine archivierten Fragen gefunden.'}
                    </p>
                  </div>
              ) : (
                  <QuestionsList
                      questions={visibleQuestions}
                      onQuestionChange={isEditMode ? onArchivedQuestionChange : undefined}
                      readOnly={!isEditMode}
                      onEditQuestion={!isEditMode ? setQuestionIdToEdit : undefined}
                      onRegenerateQuestion={!isEditMode ? regenerateSingle : undefined}
                      isRegenerateDisabled={hasActiveJob || isStartingExtension || isLoadingQuestions || isSaving || isDeleting}
                      onDeleteQuestion={!isEditMode ? deleteSingle : undefined}
                      selectedIds={selectedIds}
                      onToggleQuestion={!isEditMode ? toggleQuestion : undefined}
                      renderQuestionFooter={isEditMode ? undefined : renderCourseAssignment}
                  />
              )}
            </>
        )}
      </div>
  );
};
