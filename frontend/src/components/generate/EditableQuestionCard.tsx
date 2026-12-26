// src/components/EditableQuestionCard.tsx
// Einzelne Frage-Karte, die bearbeitet werden kann

import React, { useState, useEffect, useRef } from 'react';
import type { GeneratedQuestion } from '../../types/generatedQuestion';
import { getQuestionTypeLabel } from '../../constants/formConstants';
import { Check, Circle, CircleDot, Square, SquareCheck } from 'lucide-react';
import { FactCheckBadge } from './FactCheckBadge';

// Interface für die Props dieser Komponente
interface EditableQuestionCardProps {
  question: GeneratedQuestion;
  questionNumber?: number;
  totalQuestions?: number;
  onQuestionChange?: (updatedQuestion: GeneratedQuestion) => void;
  showCorrectAnswer?: boolean;
  readOnly?: boolean;
  onRegenerate?: (questionId: string) => void;
  isRegenerateDisabled?: boolean;
  headerExtra?: React.ReactNode; // optionaler Zusatz im Kartenkopf (z. B. Auswahl/Duplikat-Badge bei Entwürfen)
  footer?: React.ReactNode; // optionaler Bereich am Kartenende (z. B. LV-Zuordnung im Archiv)
}

function ChoiceIcon({ isMultiple, isSelected }: { isMultiple: boolean; isSelected: boolean }) {
  if (isMultiple) return isSelected ? <SquareCheck aria-hidden="true" /> : <Square aria-hidden="true" />;
  return isSelected ? <CircleDot aria-hidden="true" /> : <Circle aria-hidden="true" />;
}

export const EditableQuestionCard: React.FC<EditableQuestionCardProps> = ({
  question,
  questionNumber,
  totalQuestions,
  onQuestionChange,
  showCorrectAnswer = false,
  readOnly = false,
  onRegenerate,
  isRegenerateDisabled = false,
  headerExtra,
  footer,
}) => {
  const [localQuestion, setLocalQuestion] = useState<GeneratedQuestion>(question);

  // Lokalen State aktualisieren, wenn sich die Frage von außen ändert
  useEffect(() => {
    setLocalQuestion(question);
  }, [question]);

  const reportQuestionChange = (updatedQuestion: GeneratedQuestion, invalidatesFactCheck = true) => {
    const updatedWithFactCheck = localQuestion.fact_check && invalidatesFactCheck
      ? {
          ...updatedQuestion,
          fact_check: {
            status: 'not_checked' as const,
            evidence: [],
            note: 'Frage wurde manuell nachbearbeitet. Bitte erneut prüfen.',
          },
        }
      : updatedQuestion;
    setLocalQuestion(updatedWithFactCheck);
    onQuestionChange?.(updatedWithFactCheck);
  };

  // Änderungen sofort nach oben weitergeben
  const handleQuestionTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (readOnly || !onQuestionChange) return;
    const updated = { ...localQuestion, question: e.target.value };
    reportQuestionChange(updated);
  };

  // Schwierigkeitsgrad ändern
  const handleDifficultyChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (readOnly || !onQuestionChange) return;
    const updated = {
      ...localQuestion,
      difficulty: e.target.value as 'easy' | 'medium' | 'hard',
    };
    reportQuestionChange(updated, false);
  };

  // Antwortmöglichkeiten für SCQ/MCQ/TRUE_FALSE bearbeiten
  const handleChoiceChange = (index: number, value: string) => {
    if (readOnly || !onQuestionChange || !localQuestion.choices) {
      return;
    }
    const updatedChoices = [...localQuestion.choices];
    updatedChoices[index] = value;
    const updated = { ...localQuestion, choices: updatedChoices };
    reportQuestionChange(updated);
  };

  // SCQ/TRUE_FALSE: Setzt correct_index auf den gewählten Index
  const handleCorrectIndexChange = (index: number) => {
    if (readOnly || !onQuestionChange) return;
    const updated = { ...localQuestion, correct_index: index };
    reportQuestionChange(updated);
  };

  // MCQ: Toggelt einen Index in correct_indices (an/aus); mindestens 1 muss markiert bleiben
  const handleCorrectIndicesToggle = (index: number) => {
    if (readOnly || !onQuestionChange) return;
    const currentIndices = localQuestion.correct_indices ?? [];
    const isSelected = currentIndices.includes(index);
    if (isSelected && currentIndices.length <= 1) {
      return;
    }
    const updatedIndices = isSelected
      ? currentIndices.filter((i) => i !== index)
      : [...currentIndices, index].sort((a, b) => a - b);
    const updated = { ...localQuestion, correct_indices: updatedIndices };
    reportQuestionChange(updated);
  };

  // Erwartete Antwort für Kurzantwort-Fragen bearbeiten
  const handleAnswerChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (readOnly || !onQuestionChange) return;
    const updated = { ...localQuestion, answer: e.target.value };
    reportQuestionChange(updated);
  };

  const handleRationaleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (readOnly || !onQuestionChange) return;
    reportQuestionChange({ ...localQuestion, rationale: e.target.value });
  };

  // Automatische Höhenanpassung für Textareas
  const textareaRefs = useRef<{ [key: string]: HTMLTextAreaElement | null }>({});

  const adjustTextareaHeight = (element: HTMLTextAreaElement) => {
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  };

  useEffect(() => {
    // Höhe aller Textareas anpassen, wenn sich die Choices ändern
    Object.values(textareaRefs.current).forEach((textarea) => {
      if (textarea) {
        adjustTextareaHeight(textarea);
      }
    });
  }, [localQuestion.choices, localQuestion.answer]);

  // Hilfsfunktionen zur Typbestimmung
  const isSCQ = localQuestion.type === 'SCQ' || localQuestion.type === 'TRUE_FALSE';
  const isMCQ = localQuestion.type === 'MCQ';
  const hasChoices = (isSCQ || isMCQ) && localQuestion.choices && localQuestion.choices.length > 0;

  // Beim Bearbeiten bleibt auch ein geleertes Feld stehen.
  const hasRationale = readOnly ? Boolean(localQuestion.rationale) : localQuestion.rationale != null;
  // Kurzantworten zeigen ihre Lösung immer, deshalb auch die Begründung.
  const showRationale = hasRationale && (showCorrectAnswer || !readOnly || localQuestion.type === 'SHORT_ANSWER');

  return (
    <article className={`question-card${readOnly ? ' question-card--readonly' : ''}`}>
      <header className="question-header">
        <div className="question-header-left">
          {questionNumber && totalQuestions && (
            <span className="question-number">
              Frage {questionNumber} von {totalQuestions}
            </span>
          )}
          <span className="question-type-badge">{getQuestionTypeLabel(localQuestion.type)}</span>
          <select
            value={localQuestion.difficulty}
            onChange={handleDifficultyChange}
            aria-label="Schwierigkeit"
            disabled={readOnly}
            className={`question-difficulty-select question-difficulty-${localQuestion.difficulty}`}
          >
            <option value="easy">Einfach</option>
            <option value="medium">Mittel</option>
            <option value="hard">Schwer</option>
          </select>
          {headerExtra}
        </div>
        {onRegenerate && (
          <button
            type="button"
            className="secondary-button question-regenerate-button"
            onClick={() => onRegenerate(localQuestion.id)}
            disabled={isRegenerateDisabled}
          >
            Neu generieren
          </button>
        )}
      </header>

      <div className="question-text-container">
        <label htmlFor={`question-text-${localQuestion.id}`} className="sr-only">
          Fragetext
        </label>
        <textarea
          ref={(el) => {
            textareaRefs.current[`question-${localQuestion.id}`] = el;
            if (el) adjustTextareaHeight(el);
          }}
          id={`question-text-${localQuestion.id}`}
          value={localQuestion.question}
          onChange={handleQuestionTextChange}
          readOnly={readOnly}
          className="question-text-input"
          rows={1}
          placeholder="Frage eingeben …"
        />
      </div>

      {hasChoices && (
        <div className="question-choices-container" role="group" aria-label="Antwortmöglichkeiten">
          {isMCQ && showCorrectAnswer && !readOnly && (
            <p className="question-choices-hint">Mehrere Antworten können korrekt sein.</p>
          )}
          {localQuestion.choices!.map((choice, index) => {
            const isCorrect = showCorrectAnswer && (
              isMCQ
                ? (localQuestion.correct_indices ?? []).includes(index)
                : localQuestion.correct_index === index
            );
            const choiceId = `choice-${localQuestion.id}-${index}`;
            return (
              <div
                key={choiceId}
                className={`question-choice-item${isCorrect ? ' question-choice-item--correct' : ''}`}
              >
                <div className="question-choice-selector">
                  {showCorrectAnswer && !readOnly && (
                    <button
                      type="button"
                      aria-label={isCorrect ? 'Korrekte Antwort' : 'Als korrekt markieren'}
                      aria-pressed={isCorrect}
                      className={`question-correct-toggle${isCorrect ? ' question-correct-toggle--active' : ''}`}
                      onClick={() => (isMCQ ? handleCorrectIndicesToggle(index) : handleCorrectIndexChange(index))}
                    >
                      <ChoiceIcon isMultiple={isMCQ} isSelected={isCorrect} />
                    </button>
                  )}
                  <label htmlFor={choiceId} className="question-choice-label">
                    {String.fromCharCode(65 + index)})
                  </label>
                </div>
                <div className="question-choice-content">
                  <textarea
                    ref={(el) => {
                      textareaRefs.current[choiceId] = el;
                      if (el) adjustTextareaHeight(el);
                    }}
                    id={choiceId}
                    value={choice}
                    onChange={(e) => {
                      if (!readOnly) {
                        adjustTextareaHeight(e.target);
                        handleChoiceChange(index, e.target.value);
                      }
                    }}
                    readOnly={readOnly}
                    className="question-choice-input"
                    placeholder={`Antwortmöglichkeit ${index + 1}`}
                    rows={1}
                  />
                  {isCorrect && (
                    <span className="question-correct-badge"><Check aria-hidden="true" />Korrekt</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bei Kurzantwort-Fragen die erwartete Antwort anzeigen */}
      {localQuestion.type === 'SHORT_ANSWER' && (
        <div className="question-answer-container">
          <label
            htmlFor={`answer-${localQuestion.id}`}
            className="question-answer-label"
          >
            Erwartete Antwort:
          </label>
          <textarea
            ref={(el) => {
              const key = `answer-${localQuestion.id}`;
              textareaRefs.current[key] = el;
              if (el) adjustTextareaHeight(el);
            }}
            id={`answer-${localQuestion.id}`}
            value={localQuestion.answer || ''}
            onChange={(e) => {
              if (!readOnly) {
                adjustTextareaHeight(e.target);
                handleAnswerChange(e);
              }
            }}
            readOnly={readOnly}
            className="question-answer-input"
            placeholder="Erwartete Antwort eingeben …"
            rows={1}
          />
        </div>
      )}
      {showRationale && (
        <div className="question-answer-container">
          <label htmlFor={`rationale-${localQuestion.id}`} className="question-answer-label">
            Begründung:
          </label>
          <textarea
            ref={(el) => {
              textareaRefs.current[`rationale-${localQuestion.id}`] = el;
              if (el) adjustTextareaHeight(el);
            }}
            id={`rationale-${localQuestion.id}`}
            value={localQuestion.rationale ?? ''}
            onChange={handleRationaleChange}
            readOnly={readOnly}
            className="question-answer-input"
            placeholder="Begründung eingeben …"
            rows={1}
          />
        </div>
      )}
      <FactCheckBadge factCheck={localQuestion.fact_check} questionId={localQuestion.id} />
      {footer && <div className="question-card-footer">{footer}</div>}
    </article>
  );
};
