// src/components/archive/AlternativesPreview.tsx
// Neue Fassungen bestehender Fragen: einzeln vergleichen oder alle auf einmal entscheiden.

import React, { useState } from 'react';
import { ConfirmDialog, ErrorBanner } from '../shared';
import { FormattedText } from '../shared/FormattedText';
import type { Alternative, ArchiveDraft } from '../../types/collectionExtension';
import { AlternativeComparisonDialog } from './AlternativeComparisonDialog';

interface AlternativesPreviewProps {
  alternatives: Alternative[];
  unrevisedCount: number;
  isComparisonOpen: boolean;
  isSubmitting: boolean;
  error: string | null;
  onComparisonOpenChange: (isOpen: boolean) => void;
  onDraftChange: (draft: ArchiveDraft) => void;
  onReplace: (alternatives: Alternative[]) => Promise<void>;
  onAdd: (alternative: Alternative) => Promise<void>;
  onDiscard: (alternatives: Alternative[]) => Promise<void>;
}

export const AlternativesPreview: React.FC<AlternativesPreviewProps> = ({
  alternatives,
  unrevisedCount,
  isComparisonOpen,
  isSubmitting,
  error,
  onComparisonOpenChange,
  onDraftChange,
  onReplace,
  onAdd,
  onDiscard,
}) => {
  const [isConfirmingReplaceAll, setIsConfirmingReplaceAll] = useState(false);
  const count = alternatives.length;
  const hasMultiple = count > 1;

  async function replaceAll(): Promise<void> {
    await onReplace(alternatives);
    setIsConfirmingReplaceAll(false);
  }

  return (
    <section className="draft-preview" aria-label="Neue Alternativen">
      <div className="draft-preview__header">
        <div>
          <h2 className="draft-preview__title">
            {hasMultiple ? `Neue Alternativen zu ${count} Fragen` : 'Neue Alternative zu einer Frage'}
          </h2>
          <p className="draft-preview__subtitle">
            {hasMultiple
              ? 'Vergleichen Sie jede neue Fassung mit der bisherigen Frage oder ersetzen Sie alle auf einmal.'
              : <FormattedText text={alternatives[0].question.question} />}
          </p>
          {unrevisedCount > 0 && (
            <p className="draft-preview__subtitle">
              Zu {unrevisedCount} {unrevisedCount === 1 ? 'markierten Frage' : 'markierten Fragen'} hat die KI keine
              brauchbare neue Fassung geliefert.
            </p>
          )}
        </div>
        <div className="draft-preview__actions">
          {hasMultiple && (
            <>
              <button
                type="button"
                className="secondary-button"
                onClick={() => onDiscard(alternatives)}
                disabled={isSubmitting}
              >
                Alle verwerfen
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setIsConfirmingReplaceAll(true)}
                disabled={isSubmitting}
              >
                Alle ersetzen
              </button>
            </>
          )}
          <button type="button" className="primary-button" onClick={() => onComparisonOpenChange(true)}>
            Vergleichen
          </button>
        </div>
      </div>
      {!isComparisonOpen && <ErrorBanner message={error} />}
      <AlternativeComparisonDialog
        isOpen={isComparisonOpen}
        alternatives={alternatives}
        isSubmitting={isSubmitting}
        error={error}
        onDraftChange={onDraftChange}
        onReplace={(alternative) => onReplace([alternative])}
        onAdd={onAdd}
        onDiscard={(alternative) => onDiscard([alternative])}
        onClose={() => onComparisonOpenChange(false)}
      />
      <ConfirmDialog
        isOpen={isConfirmingReplaceAll}
        title={`${count} Fragen ersetzen`}
        description="Die bisherigen Fassungen dieser Fragen gehen dabei verloren. Möchten Sie fortfahren?"
        confirmLabel="Alle ersetzen"
        isLoading={isSubmitting}
        onConfirm={replaceAll}
        onCancel={() => setIsConfirmingReplaceAll(false)}
      />
    </section>
  );
};
