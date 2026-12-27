// src/components/generate/QuestionSelectionBar.tsx
// Zeile über der Fragenliste: alle markieren und die markierten Fragen gemeinsam bearbeiten.

import React from 'react';
import { RefreshCw, Trash2 } from 'lucide-react';

interface QuestionSelectionBarProps {
  selectedCount: number;
  totalCount: number;
  onToggleAll: () => void;
  onDelete: () => void;
  onRegenerate?: () => void;
  isDisabled?: boolean;
  isRegenerateDisabled?: boolean;
}

export const QuestionSelectionBar: React.FC<QuestionSelectionBarProps> = ({
  selectedCount,
  totalCount,
  onToggleAll,
  onDelete,
  onRegenerate,
  isDisabled = false,
  isRegenerateDisabled = false,
}) => {
  const hasSelection = selectedCount > 0;

  return (
    <div className={`question-selection-bar${hasSelection ? ' question-selection-bar--active' : ''}`}>
      <label className="question-select">
        <input
          type="checkbox"
          ref={(input) => {
            if (input) input.indeterminate = hasSelection && selectedCount < totalCount;
          }}
          checked={selectedCount === totalCount}
          onChange={onToggleAll}
          disabled={isDisabled}
        />
        Alle markieren
      </label>
      {hasSelection && (
        <>
          <span className="question-selection-count" role="status">
            {selectedCount} von {totalCount} markiert
          </span>
          {onRegenerate && (
            <button
              type="button"
              className="secondary-button"
              onClick={onRegenerate}
              disabled={isDisabled || isRegenerateDisabled}
            >
              <RefreshCw aria-hidden="true" />
              Markierte neu generieren
            </button>
          )}
          <button
            type="button"
            className="secondary-button danger-text-button"
            onClick={onDelete}
            disabled={isDisabled}
          >
            <Trash2 aria-hidden="true" />
            Markierte löschen
          </button>
        </>
      )}
    </div>
  );
};
