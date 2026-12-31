// src/components/QuestionsList.tsx
// Container, der alle generierten Fragen anzeigt und verwaltet.
import React, { useCallback, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { GeneratedQuestion } from '../../types/generatedQuestion';
import { EditableQuestionCard } from './EditableQuestionCard';

// Definiert, welche Daten (Props) diese Komponente von außen erhält
interface QuestionsListProps<T extends GeneratedQuestion = GeneratedQuestion> {
  questions: T[]; // Array aller generierten Fragen
  onQuestionChange?: (updatedQuestion: T) => void; // Funktion bei Frageänderung (optional für read-only)
  readOnly?: boolean; // Wenn true, werden Fragen nicht editierbar angezeigt
  onEditQuestion?: (questionId: string) => void;
  onRegenerateQuestion?: (questionId: string) => void; // optionaler "Neu generieren"-Trigger je Karte
  isRegenerateDisabled?: boolean;
  onDeleteQuestion?: (questionId: string) => void;
  selectedIds?: string[];
  onToggleQuestion?: (questionId: string) => void; // blendet je Karte ein Kästchen zum Markieren ein
  description?: React.ReactNode; // Optionaler Beschreibungstext (null blendet Beschreibung aus)
  renderQuestionHeader?: (question: T, index: number) => React.ReactNode; // optionaler Zusatz im Kartenkopf
  renderQuestionFooter?: (question: GeneratedQuestion) => React.ReactNode; // optionaler Zusatz unter jeder Frage
}

export function QuestionsList<T extends GeneratedQuestion = GeneratedQuestion>({
  questions,
  onQuestionChange,
  readOnly = false,
  onEditQuestion,
  onRegenerateQuestion,
  isRegenerateDisabled = false,
  onDeleteQuestion,
  selectedIds = [],
  onToggleQuestion,
  description,
  renderQuestionHeader,
  renderQuestionFooter,
}: QuestionsListProps<T>) {
  // State für die Anzeige der richtigen Antworten (bei allen Fragen mit Antwortoptionen relevant)
  const [showCorrectAnswer, setShowCorrectAnswer] = useState<boolean>(false);

  const handleQuestionChange = useCallback(
    (updated: GeneratedQuestion) => onQuestionChange?.(updated as T),
    [onQuestionChange],
  );

  // Sobald etwas markiert ist, genügt ein Klick auf die Karte. Als Ref, damit das erste Kästchen nicht alle Karten neu zeichnet.
  const isSelecting = selectedIds.length > 0;
  const isSelectingRef = useRef(isSelecting);
  isSelectingRef.current = isSelecting;
  const handleCardClick = useCallback((questionId: string) => {
    if (isSelectingRef.current) onToggleQuestion?.(questionId);
  }, [onToggleQuestion]);

  // Wenn keine Fragen vorhanden sind, nichts anzeigen
  if (questions.length === 0) {
    return null;
  }

  const descriptionContent =
    description !== undefined
      ? description
      : readOnly
        ? null
        : 'Prüfen Sie Inhalte, Schwierigkeit und Antworten. Alle Felder lassen sich direkt bearbeiten.';
  const hasSolution = questions.some(
    (q) => q.type !== 'SHORT_ANSWER' && (q.correct_index != null || Boolean(q.correct_indices?.length)),
  );
  const checkedQuestions = questions.filter((question) => question.fact_check != null);
  const supportedCount = checkedQuestions.filter((question) => question.fact_check?.status === 'supported').length;

  return (
    <section className="questions-section">
      {descriptionContent !== null && (
        <p className="questions-description">{descriptionContent}</p>
      )}

      {(checkedQuestions.length > 0 || hasSolution) && (
        <div className="questions-toolbar">
          {checkedQuestions.length > 0 && (
            <p className="fact-check-summary" role="status">
              {supportedCount} von {checkedQuestions.length} {checkedQuestions.length === 1 ? 'geprüften Frage' : 'geprüften Fragen'} belegt
            </p>
          )}
          {hasSolution && (
            <button
              type="button"
              className="secondary-button"
              aria-pressed={showCorrectAnswer}
              onClick={() => setShowCorrectAnswer(!showCorrectAnswer)}
            >
              {showCorrectAnswer ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              {showCorrectAnswer ? 'Antwort ausblenden' : 'Richtige Antwort anzeigen'}
            </button>
          )}
        </div>
      )}

      {/* Für jede Frage wird eine bearbeitbare Karte gerendert */}
      <div className={`questions-list${isSelecting ? ' questions-list--selecting' : ''}`}>
        {questions.map((q, index) => (
          <EditableQuestionCard
            key={q.id}
            question={q}
            questionNumber={index + 1}
            totalQuestions={questions.length}
            onQuestionChange={onQuestionChange ? handleQuestionChange : undefined}
            showCorrectAnswer={showCorrectAnswer}
            readOnly={readOnly}
            onEdit={onEditQuestion}
            onRegenerate={onRegenerateQuestion}
            isRegenerateDisabled={isRegenerateDisabled}
            headerExtra={renderQuestionHeader?.(q, index)}
            onDelete={onDeleteQuestion}
            isSelected={selectedIds.includes(q.id)}
            onToggleSelected={onToggleQuestion}
            onCardClick={handleCardClick}
            renderFooter={renderQuestionFooter}
          />
        ))}
      </div>
    </section>
  );
};
