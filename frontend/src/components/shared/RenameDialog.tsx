// src/components/shared/RenameDialog.tsx
// Ändert den Titel einer Fragensammlung oder eines Foliendecks.

import React, { useState } from 'react';
import { getUserFriendlyMessage } from '../../error-handling/errorMappers';
import { MAX_DECK_NAME_LENGTH, MIN_DECK_NAME_LENGTH } from '../../validators/slidesFinalizeValidator';
import { ErrorBanner } from './ErrorBanner';
import { Modal } from './Modal';

interface RenameDialogProps {
  currentTitle: string;
  hint?: string;
  onSave: (title: string) => Promise<void>;
  onClose: () => void;
}

export const RenameDialog: React.FC<RenameDialogProps> = ({ currentTitle, hint, onSave, onClose }) => {
  const [title, setTitle] = useState(currentTitle);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = title.trim();
  const canSave = trimmed.length >= MIN_DECK_NAME_LENGTH && trimmed !== currentTitle;

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (!canSave || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      await onSave(trimmed);
      onClose();
    } catch (saveError) {
      console.error('Fehler beim Umbenennen:', saveError);
      setError(getUserFriendlyMessage(saveError));
      setIsSaving(false);
    }
  }

  return (
    <Modal
      isOpen
      title="Titel ändern"
      labelledById="rename-title"
      onClose={onClose}
      closeOnOverlayClick={false}
      closeOnEscape={!isSaving}
    >
      <form onSubmit={handleSubmit} className="extend-collection-form">
        <div className="form-group">
          <label htmlFor="rename-input" className="form-label">Titel</label>
          <input
            id="rename-input"
            type="text"
            className="form-input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onFocus={(event) => event.target.select()}
            maxLength={MAX_DECK_NAME_LENGTH}
            disabled={isSaving}
            autoFocus
          />
          <span className="form-helper">Mindestens {MIN_DECK_NAME_LENGTH} Zeichen.{hint && ` ${hint}`}</span>
        </div>
        <ErrorBanner message={error} />
        <div className="questions-modal-actions">
          <button type="button" className="secondary-button" onClick={onClose} disabled={isSaving}>
            Abbrechen
          </button>
          <button type="submit" className="primary-button" disabled={isSaving || !canSave}>
            {isSaving ? 'Wird gespeichert …' : 'Speichern'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
