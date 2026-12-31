// src/hooks/questions/useCollectionExtension.ts
// Startet die Erweiterung einer Sammlung: Parameter laden, Anzahl validieren,
// Job starten (mit Sperre gegen Doppelklick) und Fehler verständlich aufbereiten.

import { useCallback, useRef, useState } from 'react';
import { useJobContext } from '../../context/JobContext';
import { ApiError, NetworkError } from '../../error-handling/AppErrors';
import { getUserFriendlyMessage } from '../../error-handling/errorMappers';
import {
  acceptArchiveDrafts,
  discardArchiveDrafts,
  getArchiveDrafts,
  getCollectionExtensionParameters,
  regenerateArchiveQuestions,
  replaceArchiveQuestions,
  startCollectionExtension,
} from '../../services/questionsApi';
import {
  EXTENSION_COUNT_MAX,
  EXTENSION_COUNT_MIN,
  type Alternative,
  type ArchiveDraft,
  type CollectionExtensionParameters,
} from '../../types/collectionExtension';
import type { GeneratedQuestion } from '../../types/generatedQuestion';
import type { JobCreateResponse } from '../../types/jobs';
import { calculateQuestionDiff } from '../../utils/questionUtils';

export const DEFAULT_EXTENSION_COUNT = 10;

export function validateExtensionCount(value: unknown): string | null {
  const count = typeof value === 'string' ? Number(value.trim() === '' ? NaN : value) : value;
  if (typeof count !== 'number' || !Number.isInteger(count)) {
    return 'Bitte eine ganze Zahl eingeben.';
  }
  if (count < EXTENSION_COUNT_MIN || count > EXTENSION_COUNT_MAX) {
    return `Die Anzahl muss zwischen ${EXTENSION_COUNT_MIN} und ${EXTENSION_COUNT_MAX} liegen.`;
  }
  return null;
}

export function toExtensionErrorMessage(error: unknown): string {
  if (error instanceof NetworkError) {
    return 'Backend nicht erreichbar. Bitte Verbindung prüfen und erneut versuchen.';
  }
  if (error instanceof ApiError) {
    if (error.statusCode === 409) {
      return 'Für diese Sammlung läuft bereits eine Erweiterung. Bitte warten, bis sie abgeschlossen ist.';
    }
    if (error.statusCode === 422 && error.code !== 'question_invalid') {
      return 'Die gespeicherten Parameter dieser Sammlung sind ungültig. Eine Erweiterung ist nicht möglich.';
    }
  }
  return getUserFriendlyMessage(error);
}

export function getSharedCourseIds(questions: GeneratedQuestion[]): string[] {
  if (questions.length === 0) return [];
  const [first, ...rest] = questions;
  const firstIds = Array.from(new Set(first.course_ids ?? []));
  return firstIds.filter((courseId) =>
    rest.every((question) => (question.course_ids ?? []).includes(courseId)),
  );
}

type ReloadCollection = () => Promise<void> | void;

export function useCollectionExtension(requestId: string) {
  const { activeJob, addJob, dismissJob } = useJobContext();
  const [parameters, setParameters] = useState<CollectionExtensionParameters | null>(null);
  const [isLoadingParameters, setIsLoadingParameters] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<ArchiveDraft[]>([]);
  const [originalDrafts, setOriginalDrafts] = useState<ArchiveDraft[]>([]);
  const [unrevisedCount, setUnrevisedCount] = useState(0);
  const [selectedDraftIds, setSelectedDraftIds] = useState<string[]>([]);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [isLoadingDrafts, setIsLoadingDrafts] = useState(false);
  const [isSubmittingDrafts, setIsSubmittingDrafts] = useState(false);
  const [draftsError, setDraftsError] = useState<string | null>(null);
  const startLock = useRef(false); // synchron, da setState bei Doppelklick zu spät greift
  const parametersRef = useRef<CollectionExtensionParameters | null>(null);
  parametersRef.current = parameters;

  const hasActiveJob = activeJob?.status === 'pending' || activeJob?.status === 'running';
  const extensionJobError =
    activeJob?.jobType === 'extend_questions' && activeJob.status === 'failed'
      ? (activeJob.errorMessage ?? 'Die Erweiterung der Sammlung ist fehlgeschlagen.')
      : null;

  const loadParameters = useCallback(async () => {
    setIsLoadingParameters(true);
    setError(null);
    try {
      setParameters(await getCollectionExtensionParameters(requestId));
    } catch (caught) {
      setParameters(null);
      setError(toExtensionErrorMessage(caught));
    } finally {
      setIsLoadingParameters(false);
    }
  }, [requestId]);

  const loadDrafts = useCallback(
    async (fallbackQuestions: GeneratedQuestion[] = []) => {
      setIsLoadingDrafts(true);
      setDraftsError(null);
      try {
        const response = await getArchiveDrafts(requestId);
        const loadedDrafts = response.drafts ?? [];
        setDrafts(loadedDrafts);
        setOriginalDrafts(structuredClone(loadedDrafts));
        setUnrevisedCount(response.unrevised_count ?? 0);
        // Als doppelt markierte Entwürfe standardmäßig abwählen.
        setSelectedDraftIds(
          loadedDrafts.filter((draft) => !draft.duplicate_of).map((draft) => draft.id),
        );

        // Neue Fassungen übernehmen die LVs ihrer Frage und brauchen keine Vorauswahl.
        if (loadedDrafts.some((draft) => !draft.target_question)) {
          let sharedCourses = getSharedCourseIds(fallbackQuestions);
          if (parametersRef.current?.request_id === requestId) {
            sharedCourses = parametersRef.current.course_ids;
          } else {
            try {
              const loadedParams = await getCollectionExtensionParameters(requestId);
              setParameters(loadedParams);
              sharedCourses = loadedParams.course_ids;
            } catch {
              // Fallback auf lokal berechnete gemeinsame LVs beibalten.
            }
          }
          setSelectedCourseIds(sharedCourses);
        } else {
          setSelectedCourseIds([]);
        }
      } catch (caught) {
        setDrafts([]);
        setOriginalDrafts([]);
        setSelectedDraftIds([]);
        setDraftsError(toExtensionErrorMessage(caught));
      } finally {
        setIsLoadingDrafts(false);
      }
    },
    [requestId],
  );

  const toggleDraftSelection = useCallback((draftId: string) => {
    setSelectedDraftIds((previous) =>
      previous.includes(draftId)
        ? previous.filter((id) => id !== draftId)
        : [...previous, draftId],
    );
  }, []);

  const updateDraft = useCallback((updatedDraft: ArchiveDraft) => {
    setDrafts((previous) =>
      previous.map((draft) => (draft.id === updatedDraft.id ? updatedDraft : draft)),
    );
  }, []);

  const toggleCourseSelection = useCallback((courseId: string) => {
    setSelectedCourseIds((previous) =>
      previous.includes(courseId)
        ? previous.filter((id) => id !== courseId)
        : [...previous, courseId],
    );
  }, []);

  // Schickt eine Entscheidung ab und nimmt die entschiedenen Entwürfe aus der Vorschau.
  const submitDecision = async (
    decidedIds: string[],
    send: () => Promise<unknown>,
    onCollectionReload?: ReloadCollection,
  ): Promise<boolean> => {
    if (decidedIds.length === 0 || isSubmittingDrafts) return false;

    setIsSubmittingDrafts(true);
    setDraftsError(null);
    try {
      await send();
      const isUndecided = (id: string) => !decidedIds.includes(id);
      setDrafts((previous) => previous.filter((draft) => isUndecided(draft.id)));
      setSelectedDraftIds((previous) => previous.filter(isUndecided));
      const isLastDecision = !drafts.some((draft) => isUndecided(draft.id));
      if (isLastDecision && activeJob?.jobType === 'extend_questions' && activeJob.status === 'completed') {
        dismissJob();
      }
      await onCollectionReload?.();
      return true;
    } catch (caught) {
      setDraftsError(toExtensionErrorMessage(caught));
      return false;
    } finally {
      setIsSubmittingDrafts(false);
    }
  };

  const acceptSelectedDrafts = async (onCollectionReload?: ReloadCollection): Promise<boolean> => {
    if (selectedDraftIds.length === 0) return false;
    const selectedDrafts = drafts.filter((draft) => selectedDraftIds.includes(draft.id));
    return submitDecision(
      drafts.map((draft) => draft.id),
      () => acceptArchiveDrafts(requestId, {
        generated_question_ids: selectedDraftIds,
        changes: calculateQuestionDiff(selectedDrafts, originalDrafts),
        course_ids: selectedCourseIds,
      }),
      onCollectionReload,
    );
  };

  const replaceQuestions = async (
    alternatives: Alternative[],
    onCollectionReload?: ReloadCollection,
  ): Promise<boolean> => {
    const replacements = alternatives.map((alternative) => alternative.draft);
    const draftIds = replacements.map((draft) => draft.id);
    return submitDecision(
      draftIds,
      () => replaceArchiveQuestions(requestId, {
        generated_question_ids: draftIds,
        changes: calculateQuestionDiff(replacements, originalDrafts),
      }),
      onCollectionReload,
    );
  };

  const addAlternative = async (
    { draft, question }: Alternative,
    onCollectionReload?: ReloadCollection,
  ): Promise<boolean> =>
    submitDecision(
      [draft.id],
      () => acceptArchiveDrafts(requestId, {
        generated_question_ids: [draft.id],
        changes: calculateQuestionDiff([draft], originalDrafts),
        course_ids: question.course_ids ?? [],
      }),
      onCollectionReload,
    );

  const discardDrafts = async (
    discardedDrafts: ArchiveDraft[],
    onCollectionReload?: ReloadCollection,
  ): Promise<boolean> => {
    const draftIds = discardedDrafts.map((draft) => draft.id);
    return submitDecision(draftIds, () => discardArchiveDrafts(requestId, draftIds), onCollectionReload);
  };

  // Ohne ihre bisherige Frage ist eine neue Fassung nur noch ein gewöhnlicher Entwurf.
  const detachDrafts = (deletedQuestionIds: string[]) => {
    setDrafts((previous) =>
      previous.map((draft) =>
        draft.target_question && deletedQuestionIds.includes(draft.target_question.id)
          ? { ...draft, target_question: null }
          : draft,
      ),
    );
  };

  const startJob = async (requestJob: () => Promise<JobCreateResponse>): Promise<boolean> => {
    if (startLock.current || hasActiveJob) return false;

    startLock.current = true;
    setIsStarting(true);
    setError(null);
    try {
      const result = await requestJob();
      addJob(result.job_id, 'extend_questions');
      return true;
    } catch (caught) {
      setError(toExtensionErrorMessage(caught));
      return false;
    } finally {
      startLock.current = false;
      setIsStarting(false);
    }
  };

  // Gibt true zurück, wenn ein Job gestartet wurde.
  const start = async (count: number): Promise<boolean> => {
    const validationError = validateExtensionCount(count);
    if (validationError) {
      setError(validationError);
      return false;
    }
    return startJob(() => startCollectionExtension(requestId, count));
  };

  const regenerateQuestions = async (questionIds: string[], instruction: string): Promise<boolean> => {
    const isStarted = await startJob(() => regenerateArchiveQuestions(requestId, questionIds, instruction));
    // Der Server verwirft beim Start die noch offenen Entwürfe.
    if (isStarted) setDrafts([]);
    return isStarted;
  };

  const resetError = useCallback(() => setError(null), []);

  return {
    parameters,
    isLoadingParameters,
    isStarting,
    hasActiveJob,
    error,
    extensionJobError,
    drafts,
    unrevisedCount,
    selectedDraftIds,
    selectedCourseIds,
    isLoadingDrafts,
    isSubmittingDrafts,
    draftsError,
    loadParameters,
    loadDrafts,
    toggleDraftSelection,
    updateDraft,
    toggleCourseSelection,
    acceptSelectedDrafts,
    replaceQuestions,
    addAlternative,
    discardDrafts,
    detachDrafts,
    regenerateQuestions,
    start,
    resetError,
  };
}

