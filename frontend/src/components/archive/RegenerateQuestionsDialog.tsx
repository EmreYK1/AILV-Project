// src/components/archive/RegenerateQuestionsDialog.tsx
// Fragt vor dem Neu-Generieren, was an den ausgewählten Fragen nicht gepasst hat.

import React, { useEffect, useState } from 'react';
import { ErrorBanner, Modal } from '../shared';
import { MAX_QUESTION_COUNT } from '../../constants/formConstants';
import { INSTRUCTION_MAX_LENGTH } from '../../types/collectionExtension';

interface RegenerateQuestionsDialogProps {
  isOpen: boolean;
  questionCount: number;
  hasOpenDrafts: boolean;
  isStarting: boolean;
  error: string | null;
  onSubmit: (instruction: string) => void;
  onClose: () => void;
}

export const RegenerateQuestionsDialog: React.FC<RegenerateQuestionsDialogProps> = ({
  isOpen,
  questionCount,
  hasOpenDrafts,
  isStarting,
  error,
  onSubmit,
  onClose,
}) => {
  const [instruction, setInstruction] = useState('');

  useEffect(() => {
    if (isOpen) setInstruction('');
  }, [isOpen]);

  const isSingle = questionCount === 1;
  const isTooMany = questionCount > MAX_QUESTION_COUNT;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    onSubmit(instruction);
  }

  return (
    <Modal
      isOpen={isOpen}
      title={isSingle ? 'Frage neu generieren' : `${questionCount} Fragen neu generieren`}
      onClose={onClose}
      closeOnOverlayClick={false}
      closeOnEscape={!isStarting}
    >
      <form onSubmit={handleSubmit} className="extend-collection-form">
        <div className="form-group">
          <label htmlFor="regenerate-instruction" className="form-label">
            Was hat nicht gepasst? (optional)
          </label>
          <textarea
            id="regenerate-instruction"
            className="form-textarea"
            rows={5}
            maxLength={INSTRUCTION_MAX_LENGTH}
            value={instruction}
            onChange={(event) => setInstruction(event.target.value)}
            placeholder="z. B. Zu leicht. Bitte mit einem Praxisbeispiel und ähnlicheren Antworten."
            disabled={isStarting}
            autoFocus
          />
          <span className="form-helper">
            {isSingle ? '' : 'Die Anmerkung gilt für alle markierten Fragen. '}
            Ohne Anmerkung schreibt die KI inhaltlich andere Fragen mit gleichem Fragetyp und gleicher Schwierigkeit.
          </span>
        </div>

        <p className="form-helper" role="note">
          {isSingle ? 'Die bisherige Frage bleibt' : 'Die bisherigen Fragen bleiben'}, bis Sie die neue Fassung übernehmen.
          {hasOpenDrafts && ' Noch offene Entwürfe dieser Sammlung werden beim Start verworfen.'}
        </p>

        <ErrorBanner
          message={isTooMany ? `Es lassen sich höchstens ${MAX_QUESTION_COUNT} Fragen auf einmal neu generieren.` : error}
        />

        <div className="questions-modal-actions">
          <button type="button" className="secondary-button" onClick={onClose} disabled={isStarting}>
            Abbrechen
          </button>
          <button type="submit" className="primary-button" disabled={isStarting || isTooMany}>
            {isStarting ? 'Wird gestartet …' : 'Neu generieren'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
