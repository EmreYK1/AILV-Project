// src/components/archive/AlternativeComparisonDialog.tsx
// Stellt Fragen und ihre neu generierten Alternativen nacheinander zur Entscheidung.

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { EditableQuestionCard } from '../generate';
import { ErrorBanner, Modal } from '../shared';
import type { Alternative, ArchiveDraft } from '../../types/collectionExtension';
import { DuplicateBadge } from './DuplicateBadge';

interface AlternativeComparisonDialogProps {
  isOpen: boolean;
  alternatives: Alternative[];
  isSubmitting: boolean;
  error: string | null;
  onDraftChange: (draft: ArchiveDraft) => void;
  onReplace: (alternative: Alternative) => void;
  onAdd: (alternative: Alternative) => void;
  onDiscard: (alternative: Alternative) => void;
  onClose: () => void;
}

export const AlternativeComparisonDialog: React.FC<AlternativeComparisonDialogProps> = ({
  isOpen,
  alternatives,
  isSubmitting,
  error,
  onDraftChange,
  onReplace,
  onAdd,
  onDiscard,
  onClose,
}) => {
  const [index, setIndex] = useState(0);
  // Nach einer Entscheidung rückt die nächste Alternative nach, am Ende die vorherige.
  const position = Math.min(index, alternatives.length - 1);
  const alternative = alternatives[position];
  const { draft, question } = alternative;

  return (
    <Modal
      isOpen={isOpen}
      title="Bisherige Frage und Alternative vergleichen"
      onClose={onClose}
      closeOnOverlayClick={!isSubmitting}
      closeOnEscape={!isSubmitting}
      size="large"
      variant="result"
      labelledById="alternative-comparison-title"
    >
      {alternatives.length > 1 && (
        <div className="alternative-comparison-navigation">
          <button
            type="button"
            className="icon-button"
            aria-label="Vorherige Alternative"
            onClick={() => setIndex(position - 1)}
            disabled={isSubmitting || position === 0}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <span role="status">{position + 1} von {alternatives.length}</span>
          <button
            type="button"
            className="icon-button"
            aria-label="Nächste Alternative"
            onClick={() => setIndex(position + 1)}
            disabled={isSubmitting || position === alternatives.length - 1}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      )}
      <div className="alternative-comparison">
        <div>
          <h3 className="alternative-comparison-heading">Bisherige Frage</h3>
          <EditableQuestionCard key={question.id} question={question} readOnly showCorrectAnswer />
        </div>
        <div>
          <h3 className="alternative-comparison-heading">Neue Alternative</h3>
          <EditableQuestionCard
            key={draft.id}
            question={draft}
            onQuestionChange={(updated) => onDraftChange({ ...draft, ...updated })}
            showCorrectAnswer
            headerExtra={draft.duplicate_of && <DuplicateBadge kind={draft.duplicate_of.kind} />}
          />
        </div>
      </div>
      <ErrorBanner message={error} />
      <div className="questions-modal-actions">
        <button
          type="button"
          className="secondary-button questions-modal-actions-start"
          onClick={() => onDiscard(alternative)}
          disabled={isSubmitting}
        >
          Verwerfen
        </button>
        <button type="button" className="secondary-button" onClick={() => onAdd(alternative)} disabled={isSubmitting}>
          Zusätzlich übernehmen
        </button>
        <button type="button" className="primary-button" onClick={() => onReplace(alternative)} disabled={isSubmitting}>
          {isSubmitting ? 'Wird übernommen …' : 'Ersetzen'}
        </button>
      </div>
    </Modal>
  );
};
