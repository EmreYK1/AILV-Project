// src/hooks/questions/useArchiveWorkflow.ts
// Verwaltet Workflow: Archiv-Themen laden, Fragen eines Themas anzeigen, Bearbeitungsmodus

import { useState, useEffect, useCallback, useMemo } from 'react';
import { getArchiveTopics, getArchiveQuestions, updateArchiveQuestions, deleteArchiveEntry, deleteArchiveQuestions, renameCollection } from '../../services/questionsApi';
import { listCourses, setQuestionCourses, updateCollectionCourses } from '../../services/coursesApi';
import { getCourseAssignmentErrorMessage, getUserFriendlyMessage } from '../../error-handling/errorMappers';
import { toExtensionErrorMessage } from './useCollectionExtension';
import { useAutoDismiss } from '../shared/useAutoDismiss';
import type { ArchiveTopic, ArchiveFilterOptions } from '../../types/api';
import type { Course } from '../../types/courses';
import type { GeneratedQuestion } from '../../types/generatedQuestion';

// Lädt die Themenliste und, bei aktivem LV-Filter, zusätzlich die Themen je LV.
async function fetchTopics(searchTerm: string, filter: ArchiveFilterOptions) {
  const { topics } = await getArchiveTopics(searchTerm || undefined, filter);
  if (filter.unassigned) {
    return { topics, groupedTopics: { unassigned: topics } };
  }
  const groupedTopics: Record<string, ArchiveTopic[]> = {};
  await Promise.all((filter.courseIds ?? []).map(async (courseId) => {
    const response = await getArchiveTopics(searchTerm || undefined, { courseIds: [courseId] });
    groupedTopics[courseId] = response.topics;
  }));
  return { topics, groupedTopics };
}

export function useArchiveWorkflow(
  initialCourseIds: string[] = [],
  initialRequestId: string | null = null,
) {
  // State für Lehrveranstaltungen und Filter
  const [courses, setCourses] = useState<Course[]>([]);
  const [coursesError, setCoursesError] = useState<string | null>(null);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>(initialCourseIds);
  const [filterUnassigned, setFilterUnassigned] = useState<boolean>(false);
  const [groupedTopics, setGroupedTopics] = useState<Record<string, ArchiveTopic[]>>({});

  // State für Themen-Liste
  const [topics, setTopics] = useState<ArchiveTopic[]>([]);
  const [isLoadingTopics, setIsLoadingTopics] = useState<boolean>(true);
  const [topicsError, setTopicsError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');

  // State für Fragen eines ausgewählten Themas
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(initialRequestId);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [documentName, setDocumentName] = useState<string | null>(null);
  const [archivedQuestions, setArchivedQuestions] = useState<GeneratedQuestion[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState<boolean>(false);
  const [questionsError, setQuestionsError] = useState<string | null>(null);

  // State für Bearbeitungsmodus
  const [isEditMode, setIsEditMode] = useState<boolean>(false);
  const [editableQuestions, setEditableQuestions] = useState<GeneratedQuestion[]>([]);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<boolean>(false);
  const [assignmentNotice, setAssignmentNotice] = useState<string | null>(null);
  const [assignmentError, setAssignmentError] = useState<string | null>(null);

  useAutoDismiss(saveSuccess, () => setSaveSuccess(false));
  useAutoDismiss(deleteSuccess, () => setDeleteSuccess(false));
  useAutoDismiss(assignmentNotice, () => setAssignmentNotice(null));

  const resetSelectedTopicState = useCallback(() => {
    setArchivedQuestions([]);
    setEditableQuestions([]);
    setSelectedTopic(null);
    setDocumentName(null);
    setQuestionsError(null);
    setAssignmentNotice(null);
    setIsEditMode(false);
    setSaveError(null);
    setSaveSuccess(false);
    setDeleteError(null);
  }, []);

  const resetQuestionViewBeforeLoad = useCallback(() => {
    setQuestionsError(null);
    setSaveError(null);
    setSaveSuccess(false);
    setIsEditMode(false);
  }, []);

  // Lehrveranstaltungen beim Mounten laden
  useEffect(() => {
    let cancelled = false;
    const loadCourses = async () => {
      try {
        const data = await listCourses();
        if (!cancelled) setCourses(data);
      } catch (error) {
        console.error('Fehler beim Laden der Lehrveranstaltungen:', error);
        if (!cancelled) setCoursesError(getUserFriendlyMessage(error));
      }
    };
    loadCourses();
    return () => {
      cancelled = true;
    };
  }, []);

  // Filter-Aktionen
  const handleSelectAll = useCallback(() => {
    setSelectedCourseIds([]);
    setFilterUnassigned(false);
  }, []);

  const handleSelectUnassigned = useCallback(() => {
    setSelectedCourseIds([]);
    setFilterUnassigned(true);
  }, []);

  const handleToggleCourse = useCallback((courseId: string) => {
    setFilterUnassigned(false);
    setSelectedCourseIds((prev) => {
      if (prev.includes(courseId)) {
        return prev.filter((id) => id !== courseId);
      }
      return [...prev, courseId];
    });
  }, []);

  // Aktive Filteroptionen ermitteln
  const activeFilter = useMemo<ArchiveFilterOptions>(() => {
    if (filterUnassigned) return { unassigned: true };
    return selectedCourseIds.length > 0 ? { courseIds: selectedCourseIds } : {};
  }, [filterUnassigned, selectedCourseIds]);

  const reloadTopics = async () => {
    const result = await fetchTopics(searchTerm, activeFilter);
    setTopics(result.topics);
    setGroupedTopics(result.groupedTopics);
  };

  // Themen laden – sofort beim Mount/Filterwechsel, danach mit 300ms Debounce bei Sucheingabe
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setIsLoadingTopics(true);
      setTopicsError(null);
      try {
        const result = await fetchTopics(searchTerm, activeFilter);
        if (!cancelled) {
          setTopics(result.topics);
          setGroupedTopics(result.groupedTopics);
        }
      } catch (error) {
        console.error('Fehler beim Laden der Archiv-Themen:', error);
        if (!cancelled) setTopicsError(getUserFriendlyMessage(error));
      } finally {
        if (!cancelled) setIsLoadingTopics(false);
      }
    };

    // Erster Load ohne Verzögerung, Suchanfragen mit 300ms Debounce
    const delay = searchTerm ? 300 : 0;
    const timer = setTimeout(load, delay);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchTerm, activeFilter]);

  // Lade Fragen, wenn ein Thema ausgewählt wurde – mit Erhalt des aktiven Filters
  const loadSelectedQuestions = useCallback(async () => {
    if (!selectedRequestId) {
      resetSelectedTopicState();
      return;
    }

    setIsLoadingQuestions(true);
    resetQuestionViewBeforeLoad();
    try {
      const response = await getArchiveQuestions(selectedRequestId, activeFilter);
      setArchivedQuestions(response.questions);
      setEditableQuestions([]); // Leeren beim Laden
      setSelectedTopic(response.topic);
      setDocumentName(response.document_name ?? null);
    } catch (error) {
      console.error('Fehler beim Laden der archivierten Fragen:', error);
      setQuestionsError(getUserFriendlyMessage(error));
      setArchivedQuestions([]);
      setEditableQuestions([]);
      setSelectedTopic(null);
      setDocumentName(null);
    } finally {
      setIsLoadingQuestions(false);
    }
  }, [selectedRequestId, activeFilter, resetQuestionViewBeforeLoad, resetSelectedTopicState]);

  useEffect(() => {
    void loadSelectedQuestions();
  }, [loadSelectedQuestions]);

  // Lädt nach Übernehmen/Verwerfen von Entwürfen die aktuelle Sammlung und Themenübersicht neu.
  const handleReloadCollection = async () => {
    if (!selectedRequestId) return;
    try {
      const response = await getArchiveQuestions(selectedRequestId, activeFilter);
      setArchivedQuestions(response.questions);
      setEditableQuestions([]);
      setSelectedTopic(response.topic);

      await reloadTopics();
    } catch (error) {
      console.error('Fehler beim Neuladen der Sammlung:', error);
      setQuestionsError(getUserFriendlyMessage(error));
    }
  };

  // Zurück zur Themen-Liste — Reset erfolgt automatisch über den useEffect
  const handleBackToList = () => {
    setSelectedRequestId(null);
  };

  // Auswahl eines Themas behandeln
  const handleTopicSelect = (requestId: string) => {
    setDeleteSuccess(false);
    setAssignmentNotice(null);
    setSelectedRequestId(requestId);
  };

  // Bearbeitungsmodus aktivieren: erstelle eine editierbare Kopie
  const handleStartEdit = () => {
    setEditableQuestions(structuredClone(archivedQuestions));
    setIsEditMode(true);
    setSaveError(null);
    setSaveSuccess(false);
  };

  // Änderung an einer Frage im Bearbeitungsmodus
  const handleArchivedQuestionChange = useCallback((updatedQuestion: GeneratedQuestion) => {
    setEditableQuestions((prevQuestions) =>
        prevQuestions.map((q) => (q.id === updatedQuestion.id ? updatedQuestion : q))
    );
  }, []);

  // Bearbeitungsmodus abbrechen: verwerfe lokale Änderungen
  const handleCancelEdit = () => {
    setEditableQuestions([]);
    setIsEditMode(false);
    setSaveError(null);
  };

  // Speichere bearbeitete Fragen
  const handleSaveArchivedQuestions = async () => {
    if (!selectedRequestId || editableQuestions.length === 0) {
      return;
    }

    setIsSaving(true);
    setSaveError(null);

    try {
      const response = await updateArchiveQuestions(selectedRequestId, editableQuestions);
      // Die Antwort enthält alle Fragen der Sammlung, auch die vom LV-Filter ausgeblendeten.
      const visibleIds = new Set(archivedQuestions.map((question) => question.id));
      setArchivedQuestions(response.questions.filter((question) => visibleIds.has(question.id)));
      setEditableQuestions([]);
      setIsEditMode(false);
      setSaveSuccess(true);
    } catch (error) {
      console.error('Fehler beim Speichern der archivierten Fragen:', error);
      setSaveError(getUserFriendlyMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  // Fehler zeigt der Dialog an, in dem die Frage bearbeitet wird.
  const handleSaveQuestion = async (question: GeneratedQuestion) => {
    if (!selectedRequestId) return;

    setSaveSuccess(false);
    const response = await updateArchiveQuestions(selectedRequestId, [question]);
    const saved = response.questions.find((candidate) => candidate.id === question.id) ?? question;
    setArchivedQuestions((previous) => previous.map((current) => (current.id === saved.id ? saved : current)));
    setSaveSuccess(true);
  };

  // Ändert ausschließlich die LV-Zuordnung einer bereits gespeicherten Frage.
  // Die Frageninhalte werden dabei nicht an den Backend-Endpunkt übertragen.
  const handleSaveQuestionCourses = async (questionId: string, courseIds: string[]) => {
    if (!selectedRequestId) return;

    setAssignmentNotice(null);
    const response = await setQuestionCourses(questionId, courseIds);

    // Erst nach erfolgreicher PUT-Antwort den lokalen Stand aktualisieren.
    setArchivedQuestions((previous) =>
        previous.map((question) =>
            question.id === questionId
                ? { ...question, course_ids: response.course_ids }
                : question
        )
    );

    try {
      // Neu laden, damit die aktive LV-Auswahl sofort korrekt greift.
      const refreshedQuestions = await getArchiveQuestions(selectedRequestId, activeFilter);
      setArchivedQuestions(refreshedQuestions.questions);

      // Themen und Gruppenzahlen ebenfalls aktualisieren.
      await reloadTopics();

      if (activeFilter.courseIds?.length || activeFilter.unassigned) {
        const stillVisible = refreshedQuestions.questions.some((question) => question.id === questionId);
        if (!stillVisible) {
          setAssignmentNotice('Die LV-Zuordnung wurde gespeichert. Die Frage passt nicht mehr zum aktiven Filter und wird deshalb hier nicht mehr angezeigt.');
        }
      }
    } catch (error) {
      // Die PUT-Änderung ist bereits gespeichert. Ein Ladefehler darf sie nicht
      // als fehlgeschlagen darstellen; die lokale Zuordnung bleibt aktualisiert.
      console.error('Archiv nach Änderung der LV-Zuordnung konnte nicht vollständig neu geladen werden:', error);
      setAssignmentNotice('Die Zuordnung wurde gespeichert. Die Archivliste konnte nicht automatisch aktualisiert werden; bitte laden Sie die Ansicht neu.');
    }
  };

  const handleSaveCollectionCourses = async (addCourseIds: string[], removeCourseIds: string[]) => {
    if (!selectedRequestId) return;

    setAssignmentNotice(null);
    await updateCollectionCourses(selectedRequestId, addCourseIds, removeCourseIds);
    setAssignmentNotice('Die LV-Zuordnung der ganzen Sammlung wurde gespeichert.');

    await handleReloadCollection();
    try {
      // Im Dialog kann eine neue LV angelegt worden sein.
      setCourses(await listCourses());
    } catch (error) {
      console.error('Fehler beim Laden der Lehrveranstaltungen:', error);
      setCoursesError(getUserFriendlyMessage(error));
    }
  };

  // Ergänzt die LV bei allen Fragen; bisherige Zuordnungen bleiben.
  const handleAssignTopic = async (requestId: string, courseId: string) => {
    setAssignmentNotice(null);
    setAssignmentError(null);
    try {
      await updateCollectionCourses(requestId, [courseId], []);
      const topicName = topics.find((topic) => topic.request_id === requestId)?.topic;
      const courseName = courses.find((course) => course.id === courseId)?.name;
      setAssignmentNotice(`„${topicName}“ wurde der Lehrveranstaltung „${courseName}“ zugeordnet.`);
      await reloadTopics();
    } catch (error) {
      console.error('Fehler beim Zuordnen der Sammlung:', error);
      setAssignmentError(getCourseAssignmentErrorMessage(error));
    }
  };

  // Fehler zeigt der Dialog an, in dem der Titel geändert wird.
  const handleRenameCollection = async (requestId: string, title: string) => {
    await renameCollection(requestId, title);
    const withNewTitle = (list: ArchiveTopic[]) =>
      list.map((topic) => (topic.request_id === requestId ? { ...topic, topic: title } : topic));
    setTopics(withNewTitle);
    setGroupedTopics((prev) => Object.fromEntries(
      Object.entries(prev).map(([courseId, list]) => [courseId, withNewTitle(list)]),
    ));
    if (selectedRequestId === requestId) setSelectedTopic(title);
  };

  const removeTopic = (requestId: string) => {
    const withoutDeleted = (list: ArchiveTopic[]) => list.filter((t) => t.request_id !== requestId);
    setTopics(withoutDeleted);
    setGroupedTopics((prev) => Object.fromEntries(
      Object.entries(prev).map(([courseId, list]) => [courseId, withoutDeleted(list)]),
    ));
    if (selectedRequestId === requestId) {
      setSelectedRequestId(null);
    }
    setDeleteSuccess(true);
  };

  // Gibt true zurück, wenn die Fragen gelöscht wurden.
  const handleDeleteQuestions = async (questionIds: string[]): Promise<boolean> => {
    if (!selectedRequestId) return false;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const response = await deleteArchiveQuestions(selectedRequestId, questionIds);
      if (response.collection_deleted) {
        removeTopic(selectedRequestId);
      } else {
        await handleReloadCollection();
      }
      return true;
    } catch (error) {
      console.error('Fehler beim Löschen der Fragen:', error);
      setDeleteError(toExtensionErrorMessage(error));
      return false;
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteArchiveEntry = async (requestId: string) => {
    setIsDeleting(true);
    setDeleteError(null);
    setDeleteSuccess(false);

    try {
      await deleteArchiveEntry(requestId);
      removeTopic(requestId);
    } catch (error) {
      console.error('Fehler beim Löschen des Archiv-Eintrags:', error);
      setDeleteError(getUserFriendlyMessage(error));
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    // States für Lehrveranstaltungen und Filter
    courses,
    coursesError,
    selectedCourseIds,
    filterUnassigned,
    groupedTopics,
    activeFilter,
    handleSelectAll,
    handleSelectUnassigned,
    handleToggleCourse,
    // States für Themen-Liste
    topics,
    isLoadingTopics,
    topicsError,
    searchTerm,
    setSearchTerm,
    // States für Fragen
    selectedRequestId,
    selectedTopic,
    documentName,
    archivedQuestions,
    isLoadingQuestions,
    questionsError,
    // States für Bearbeitungsmodus
    isEditMode,
    editableQuestions,
    isSaving,
    saveError,
    saveSuccess,
    isDeleting,
    deleteError,
    deleteSuccess,
    assignmentNotice,
    assignmentError,
    // Handlers
    handleBackToList,
    handleTopicSelect,
    handleStartEdit,
    handleArchivedQuestionChange,
    handleCancelEdit,
    handleSaveArchivedQuestions,
    handleSaveQuestion,
    handleSaveQuestionCourses,
    handleSaveCollectionCourses,
    handleAssignTopic,
    handleRenameCollection,
    handleReloadCollection,
    handleDeleteQuestions,
    handleDeleteArchiveEntry,
  };
}
