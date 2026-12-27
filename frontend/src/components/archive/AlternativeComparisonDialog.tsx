// src/components/archive/AlternativeComparisonDialog.tsx
// Stellt eine Frage und ihre neu generierte Alternative nebeneinander zur Entscheidung.

import React from 'react';
import { EditableQuestionCard } from '../generate';
import { ErrorBanner, Modal } from '../shared';
import type { ArchiveDraft } from '../../types/collectionExtension';
import type { GeneratedQuestion } from '../../types/generatedQuestion';
import { DuplicateBadge } from './DuplicateBadge';

interface AlternativeComparisonDialogProps {
  isOpen: boolean;
  question: GeneratedQuestion;
  alternative: ArchiveDraft;
  isSubmitting: boolean;
  error: string | null;
  onAlternativeChange: (alternative: ArchiveDraft) => void;
  onReplace: () => void;
  onAdd: () => void;
  onDiscard: () => void;
  onClose: () => void;
}

export const AlternativeComparisonDialog: React.FC<AlternativeComparisonDialogProps> = ({
  isOpen,
  question,
  alternative,
  isSubmitting,
  error,
  onAlternativeChange,
  onReplace,
  onAdd,
  onDiscard,
  onClose,
}) => (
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
    <div className="alternative-comparison">
      <div>
        <h3 className="alternative-comparison-heading">Bisherige Frage</h3>
        <EditableQuestionCard question={question} readOnly showCorrectAnswer />
      </div>
      <div>
        <h3 className="alternative-comparison-heading">Neue Alternative</h3>
        <EditableQuestionCard
          question={alternative}
          onQuestionChange={(updated) => onAlternativeChange({ ...alternative, ...updated })}
          showCorrectAnswer
          headerExtra={alternative.duplicate_of && <DuplicateBadge kind={alternative.duplicate_of.kind} />}
        />
      </div>
    </div>
    <ErrorBanner message={error} />
    <div className="questions-modal-actions">
      <button
        type="button"
        className="secondary-button questions-modal-actions-start"
        onClick={onDiscard}
        disabled={isSubmitting}
      >
        Verwerfen
      </button>
      <button type="button" className="secondary-button" onClick={onAdd} disabled={isSubmitting}>
        Zusätzlich übernehmen
      </button>
      <button type="button" className="primary-button" onClick={onReplace} disabled={isSubmitting}>
        {isSubmitting ? 'Wird übernommen …' : 'Ersetzen'}
      </button>
    </div>
  </Modal>
);
