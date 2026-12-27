// src/components/archive/EditQuestionDialog.tsx
// Bearbeitet eine einzelne Archivfrage, ohne die ganze Sammlung in den Bearbeitungsmodus zu setzen.

import React, { useState } from 'react';
import { EditableQuestionCard } from '../generate';
import { ConfirmDialog, ErrorBanner, Modal } from '../shared';
import { getUserFriendlyMessage } from '../../error-handling/errorMappers';
import type { GeneratedQuestion } from '../../types/generatedQuestion';

interface EditQuestionDialogProps {
  question: GeneratedQuestion;
  onSave: (question: GeneratedQuestion) => Promise<void>;
  onClose: () => void;
}

export const EditQuestionDialog: React.FC<EditQuestionDialogProps> = ({ question, onSave, onClose }) => {
  const [draft, setDraft] = useState(question);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDiscardOpen, setIsDiscardOpen] = useState(false);
  const hasChanges = JSON.stringify(draft) !== JSON.stringify(question);

  function requestClose(): void {
    if (isSaving) return;
    if (hasChanges) setIsDiscardOpen(true);
    else onClose();
  }

  async function save(): Promise<void> {
    setIsSaving(true);
    setError(null);
    try {
      await onSave(draft);
      onClose();
    } catch (saveError) {
      console.error('Fehler beim Speichern der Frage:', saveError);
      setError(getUserFriendlyMessage(saveError));
      setIsSaving(false);
    }
  }

  return (
    <>
      <Modal
        isOpen
        title="Frage bearbeiten"
        labelledById="edit-question-title"
        onClose={requestClose}
        closeOnOverlayClick={false}
        variant="result"
      >
        <EditableQuestionCard question={draft} onQuestionChange={setDraft} readOnly={isSaving} showCorrectAnswer />
        <ErrorBanner message={error} />
        <div className="questions-modal-actions">
          <button type="button" className="secondary-button" onClick={requestClose} disabled={isSaving}>
            Abbrechen
          </button>
          <button type="button" className="primary-button" onClick={save} disabled={isSaving || !hasChanges}>
            {isSaving ? 'Wird gespeichert …' : 'Speichern'}
          </button>
        </div>
      </Modal>
      <ConfirmDialog
        isOpen={isDiscardOpen}
        title="Änderungen verwerfen?"
        description="Ihre Änderungen an dieser Frage sind noch nicht gespeichert und gehen sonst verloren."
        confirmLabel="Verwerfen"
        cancelLabel="Weiter bearbeiten"
        onConfirm={onClose}
        onCancel={() => setIsDiscardOpen(false)}
      />
    </>
  );
};
