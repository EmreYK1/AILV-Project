import { useState, useEffect } from 'react';
import { Modal } from '../shared/Modal';
import { ErrorBanner } from '../shared/ErrorBanner';
import { CourseSelect } from '../courses';
import { getSlidesSaveErrorMessage } from '../../error-handling/errorMappers';
import { validateDeckName, MAX_DECK_NAME_LENGTH } from '../../validators/slidesFinalizeValidator';

interface SlidesSaveDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (name: string, courseIds: string[]) => Promise<void>;
  defaultTopic: string;
  defaultCourseIds: string[];
  isSaving?: boolean;
}

export function SlidesSaveDialog({
  isOpen,
  onClose,
  onSave,
  defaultTopic,
  defaultCourseIds,
  isSaving = false,
}: SlidesSaveDialogProps) {
  const [name, setName] = useState(defaultTopic);
  const [courseIds, setCourseIds] = useState<string[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Beim Öffnen mit den Werten aus dem Formular beginnen
  useEffect(() => {
    if (isOpen) {
      setName(defaultTopic);
      setCourseIds(defaultCourseIds);
      setSaveError(null);
    }
  }, [isOpen, defaultTopic, defaultCourseIds]);

  const validationError = validateDeckName(name);
  const isValid = validationError === null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || isSaving) return;
    setSaveError(null);
    try {
      await onSave(name.trim(), courseIds);
    } catch (error) {
      setSaveError(getSlidesSaveErrorMessage(error, courseIds.length > 0));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title="Folien speichern"
      onClose={onClose}
      closeOnOverlayClick={!isSaving}
      closeOnEscape={!isSaving}
      variant="result"
    >
      <form onSubmit={handleSubmit} className="slides-save-dialog-form">
        <div className="form-group">
          <label htmlFor="deckName" className="form-label">
            Name des Folien-Decks
          </label>
          <input
            type="text"
            id="deckName"
            className={`form-input${validationError && name.length > 0 ? ' form-input--error' : ''}`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isSaving}
            autoFocus
            maxLength={MAX_DECK_NAME_LENGTH}
          />
          <div className="slides-save-dialog-help">
            {validationError && name.length > 0 ? (
              <span className="form-error-message">{validationError}</span>
            ) : (
              <span className="form-helper">
                Geben Sie einen aussagekräftigen Namen ein, um das Deck später wiederzufinden.
              </span>
            )}
            <span className="slides-save-dialog-counter">
              {name.length}/{MAX_DECK_NAME_LENGTH} Zeichen
            </span>
          </div>
        </div>

        <CourseSelect
          selectedIds={courseIds}
          onChange={setCourseIds}
          hint="Ohne Auswahl wird das Deck allgemein gespeichert."
          disabled={isSaving}
        />

        <ErrorBanner message={saveError} />

        <div className="questions-modal-actions slides-save-dialog-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={onClose}
            disabled={isSaving}
          >
            Abbrechen
          </button>
          <button
            type="submit"
            className="primary-button"
            disabled={!isValid || isSaving}
          >
            {isSaving ? 'Wird gespeichert...' : 'Speichern'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
