// src/hooks/questions/useQuestionSelection.ts
// Markierte Fragen einer Liste, um sie gemeinsam zu löschen oder neu zu generieren.

import { useCallback, useMemo, useState } from 'react';
import type { GeneratedQuestion } from '../../types/generatedQuestion';

export function useQuestionSelection(questions: GeneratedQuestion[]) {
  const [markedIds, setMarkedIds] = useState<string[]>([]);

  // Ausgeblendete Fragen zählen nicht: Sonst träfe „Löschen“ etwas, das niemand sieht.
  const selectedIds = useMemo(() => {
    const marked = new Set(markedIds);
    return questions.map((question) => question.id).filter((id) => marked.has(id));
  }, [questions, markedIds]);

  const toggleQuestion = useCallback((questionId: string) => {
    setMarkedIds((previous) =>
      previous.includes(questionId) ? previous.filter((id) => id !== questionId) : [...previous, questionId],
    );
  }, []);

  const toggleAll = () => {
    setMarkedIds(selectedIds.length === questions.length ? [] : questions.map((question) => question.id));
  };

  const clearSelection = () => setMarkedIds([]);

  return { selectedIds, toggleQuestion, toggleAll, clearSelection };
}
