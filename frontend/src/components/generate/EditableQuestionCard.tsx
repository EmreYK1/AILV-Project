// src/components/EditableQuestionCard.tsx
// Einzelne Frage-Karte, die bearbeitet werden kann

import React, { memo, useState, useEffect, useId, useLayoutEffect, useRef } from 'react';
import type { GeneratedQuestion } from '../../types/generatedQuestion';
import { getQuestionTypeLabel } from '../../constants/formConstants';
import { Check, Circle, CircleDot, GripVertical, Pencil, RefreshCw, Square, SquareCheck, Trash2 } from 'lucide-react';
import { useChoiceDrag } from '../../hooks/questions/useChoiceDrag';
import { moveChoice } from '../../utils/questionUtils';
import { hasFormula } from '../../utils/formulaText';
import { FormattedText } from '../shared/FormattedText';
import { FactCheckBadge } from './FactCheckBadge';

// Interface für die Props dieser Komponente
interface EditableQuestionCardProps {
  question: GeneratedQuestion;
  questionNumber?: number;
  totalQuestions?: number;
  onQuestionChange?: (updatedQuestion: GeneratedQuestion) => void;
  showCorrectAnswer?: boolean;
  readOnly?: boolean;
  onEdit?: (questionId: string) => void;
  onRegenerate?: (questionId: string) => void;
  isRegenerateDisabled?: boolean;
  onDelete?: (questionId: string) => void;
  isSelected?: boolean;
  onToggleSelected?: (questionId: string) => void;
  onCardClick?: (questionId: string) => void; // Klick auf die Karte, aber nicht auf ihre Knöpfe und Felder
  headerExtra?: React.ReactNode; // optionaler Zusatz im Kartenkopf (z. B. Auswahl/Duplikat-Badge bei Entwürfen)
  // Als Funktion statt fertiger Inhalt, damit unveränderte Karten nicht neu gezeichnet werden.
  renderFooter?: (question: GeneratedQuestion) => React.ReactNode;
}

function ChoiceIcon({ isMultiple, isSelected }: { isMultiple: boolean; isSelected: boolean }) {
  if (isMultiple) return isSelected ? <SquareCheck aria-hidden="true" /> : <Square aria-hidden="true" />;
  return isSelected ? <CircleDot aria-hidden="true" /> : <Circle aria-hidden="true" />;
}

// Ein Textfeld kann keine Formeln setzen.
function QuestionField(props: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }) {
  if (props.readOnly && hasFormula(props.value)) {
    return <div className={`${props.className} question-formula-text`}><FormattedText text={props.value} /></div>;
  }
  return <textarea rows={1} {...props} />;
}

function FormulaPreview({ text, isEditing }: { text: string; isEditing: boolean }) {
  if (!isEditing || !hasFormula(text)) return null;
  return <p className="question-formula-preview"><FormattedText text={text} /></p>;
}

// Ein Klick auf eine Beschriftung löst einen zweiten auf ihrem Feld aus, deshalb zählt nur dieser.
const OWN_CLICK_SELECTOR = 'a, button, input, select, label, summary, textarea:not([readonly])';

function hasMarkedText(target: Element): boolean {
  if (target instanceof HTMLTextAreaElement) return target.selectionStart !== target.selectionEnd;
  return Boolean(window.getSelection()?.toString());
}

const cardsToFit = new Set<HTMLElement>();

function requestTextareaFit(card: HTMLElement): void {
  if (cardsToFit.size === 0) queueMicrotask(fitTextareasToContent);
  cardsToFit.add(card);
}

// Alle Karten gemeinsam und Lesen vom Schreiben getrennt: Sonst berechnet der Browser
// die ganze Seite für jedes Textfeld neu, bei vielen Fragen hunderte Male pro Klick.
function fitTextareasToContent(): void {
  const textareas = [...cardsToFit].flatMap((card) => [...card.querySelectorAll('textarea')]);
  cardsToFit.clear();
  textareas.forEach((textarea) => { textarea.style.height = 'auto'; });
  const heights = textareas.map((textarea) => textarea.scrollHeight);
  textareas.forEach((textarea, index) => { textarea.style.height = `${heights[index]}px`; });
}

// Bei bis zu 300 Karten soll ein Tastendruck oder ein Häkchen nur die betroffene Karte neu zeichnen.
export const EditableQuestionCard: React.FC<EditableQuestionCardProps> = memo(function EditableQuestionCard({
  question,
  questionNumber,
  totalQuestions,
  onQuestionChange,
  showCorrectAnswer = false,
  readOnly = false,
  onEdit,
  onRegenerate,
  isRegenerateDisabled = false,
  onDelete,
  isSelected = false,
  onToggleSelected,
  onCardClick,
  headerExtra,
  renderFooter,
}) {
  // Im Dialog steht dieselbe Frage noch einmal, ihre ID allein wäre nicht eindeutig.
  const fieldId = useId();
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

  const { draggedIndex, getGripProps, getDragStyle } = useChoiceDrag(
    (from, to) => reportQuestionChange(moveChoice(localQuestion, from, to)),
  );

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

  const handleCardClick = (event: React.MouseEvent<HTMLElement>) => {
    const target = event.target as Element;
    if (target.closest(OWN_CLICK_SELECTOR) || hasMarkedText(target)) return;
    onCardClick?.(localQuestion.id);
  };

  const cardRef = useRef<HTMLElement>(null);

  // Nur bei Änderungen an dieser Karte messen: Bei vielen Fragen ruckelt sonst jeder Tastendruck.
  useLayoutEffect(() => {
    const fitCard = () => {
      if (cardRef.current) requestTextareaFit(cardRef.current);
    };
    fitCard();

    // Zeichen wie ¹⁴ laden einen weiteren Teil der Schrift nach, danach kann der Text anders umbrechen.
    document.fonts?.addEventListener('loadingdone', fitCard);
    return () => document.fonts?.removeEventListener('loadingdone', fitCard);
  }, [localQuestion, showCorrectAnswer, readOnly]);

  // Hilfsfunktionen zur Typbestimmung
  const isSCQ = localQuestion.type === 'SCQ' || localQuestion.type === 'TRUE_FALSE';
  const isMCQ = localQuestion.type === 'MCQ';
  // Wahr/Falsch behält seine feste Reihenfolge.
  const canReorder = !readOnly && Boolean(onQuestionChange) && localQuestion.type !== 'TRUE_FALSE';
  const hasChoices = (isSCQ || isMCQ) && localQuestion.choices && localQuestion.choices.length > 0;

  // Beim Bearbeiten bleibt auch ein geleertes Feld stehen.
  const hasRationale = readOnly ? Boolean(localQuestion.rationale) : localQuestion.rationale != null;
  // Kurzantworten zeigen ihre Lösung immer, deshalb auch die Begründung.
  const showRationale = hasRationale && (showCorrectAnswer || !readOnly || localQuestion.type === 'SHORT_ANSWER');

  return (
    <article
      ref={cardRef}
      className={`question-card${readOnly ? ' question-card--readonly' : ''}${isSelected ? ' question-card--selected' : ''}`}
      onClick={handleCardClick}
    >
      <header className="question-header">
        <div className="question-header-left">
          {onToggleSelected && (
            <label className="question-select">
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => onToggleSelected(localQuestion.id)}
                aria-label={`Frage ${questionNumber ?? ''} markieren`}
              />
            </label>
          )}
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
        {(onEdit || onRegenerate || onDelete) && (
          <div className="question-header-actions">
            {onEdit && (
              <button
                type="button"
                className="icon-button question-action-button"
                aria-label={`Frage ${questionNumber ?? ''} bearbeiten`}
                title="Frage bearbeiten"
                onClick={() => onEdit(localQuestion.id)}
              >
                <Pencil aria-hidden="true" />
              </button>
            )}
            {onRegenerate && (
              <button
                type="button"
                className="icon-button question-action-button"
                aria-label={`Frage ${questionNumber ?? ''} neu generieren`}
                title="Frage neu generieren"
                onClick={() => onRegenerate(localQuestion.id)}
                disabled={isRegenerateDisabled}
              >
                <RefreshCw aria-hidden="true" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                className="icon-button icon-button--danger question-action-button"
                aria-label={`Frage ${questionNumber ?? ''} löschen`}
                title="Frage löschen"
                onClick={() => onDelete(localQuestion.id)}
              >
                <Trash2 aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </header>

      <div className="question-text-container">
        <label htmlFor={`${fieldId}-text`} className="sr-only">
          Fragetext
        </label>
        <QuestionField
          id={`${fieldId}-text`}
          value={localQuestion.question}
          onChange={handleQuestionTextChange}
          readOnly={readOnly}
          className="question-text-input"
          placeholder="Frage eingeben …"
        />
        <FormulaPreview text={localQuestion.question} isEditing={!readOnly} />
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
            const choiceId = `${fieldId}-choice-${index}`;
            return (
              <div
                key={choiceId}
                className={`question-choice-item${isCorrect ? ' question-choice-item--correct' : ''}${draggedIndex === index ? ' question-choice-item--dragged' : ''}`}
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
                <div
                  className={`question-choice-content${canReorder ? ' question-choice-content--movable' : ''}`}
                  style={getDragStyle(index)}
                >
                  {canReorder && (
                    <button
                      type="button"
                      className="question-choice-grip"
                      aria-label={`Antwort ${String.fromCharCode(65 + index)} verschieben`}
                      title="Ziehen, um die Reihenfolge zu ändern"
                      {...getGripProps(index)}
                    >
                      <GripVertical aria-hidden="true" />
                    </button>
                  )}
                  <QuestionField
                    id={choiceId}
                    value={choice}
                    onChange={(e) => handleChoiceChange(index, e.target.value)}
                    readOnly={readOnly}
                    className="question-choice-input"
                    placeholder={`Antwortmöglichkeit ${index + 1}`}
                  />
                  {isCorrect && (
                    <span className="question-correct-badge"><Check aria-hidden="true" />Korrekt</span>
                  )}
                </div>
                <FormulaPreview text={choice} isEditing={!readOnly} />
              </div>
            );
          })}
        </div>
      )}

      {/* Bei Kurzantwort-Fragen die erwartete Antwort anzeigen */}
      {localQuestion.type === 'SHORT_ANSWER' && (
        <div className="question-answer-container">
          <label
            htmlFor={`${fieldId}-answer`}
            className="question-answer-label"
          >
            Erwartete Antwort:
          </label>
          <QuestionField
            id={`${fieldId}-answer`}
            value={localQuestion.answer || ''}
            onChange={handleAnswerChange}
            readOnly={readOnly}
            className="question-answer-input"
            placeholder="Erwartete Antwort eingeben …"
          />
          <FormulaPreview text={localQuestion.answer || ''} isEditing={!readOnly} />
        </div>
      )}
      {showRationale && (
        <div className="question-answer-container">
          <label htmlFor={`${fieldId}-rationale`} className="question-answer-label">
            Begründung:
          </label>
          <QuestionField
            id={`${fieldId}-rationale`}
            value={localQuestion.rationale ?? ''}
            onChange={handleRationaleChange}
            readOnly={readOnly}
            className="question-answer-input"
            placeholder="Begründung eingeben …"
          />
          <FormulaPreview text={localQuestion.rationale ?? ''} isEditing={!readOnly} />
        </div>
      )}
      <FactCheckBadge factCheck={localQuestion.fact_check} questionId={localQuestion.id} />
      {renderFooter && <div className="question-card-footer">{renderFooter(question)}</div>}
    </article>
  );
});
