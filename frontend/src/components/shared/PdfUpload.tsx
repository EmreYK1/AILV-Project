// src/components/shared/PdfUpload.tsx
// Drag-and-Drop PDF-Upload Zone mit visuellem Feedback
import React, { useEffect, useRef, useState } from 'react';
import { usePdfUpload } from '../../hooks/shared/usePdfUpload';
import { MAX_CONTEXT_TEXT_LENGTH, MAX_PDF_SIZE_MB } from '../../constants/formConstants';
import { triggerBlobDownload } from '../../utils/downloadUtils';
import { formatInteger } from '../../utils/evaluationFormat';
import { ErrorBanner } from './ErrorBanner';

interface PdfUploadProps {
  extractedText: string | undefined;
  onExtractedText: (text: string | undefined, documentId?: string) => void;
  disabled?: boolean;
}

export const PdfUpload: React.FC<PdfUploadProps> = ({ extractedText, onExtractedText, disabled = false }) => {
  const { file, loading, error, uploadFile, reset } = usePdfUpload({
    onExtractedText,
  });

  useEffect(
    function resetWhenTextWasRemoved() {
      if (!extractedText) {
        reset();
      }
    },
    [extractedText, reset]
  );

  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      void uploadFile(droppedFile);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;
    // Ohne Leeren meldet der Browser dieselbe Datei beim nächsten Mal nicht als Änderung.
    e.target.value = '';
    void uploadFile(selectedFile);
  }

  function openFilePicker() {
    inputRef.current?.click();
  }

  return (
    <div className="pdf-upload-container">
      <ErrorBanner message={error} />

      {/* Verstecktes File-Input */}
      <input
        ref={inputRef}
        id="pdf-upload"
        type="file"
        accept="application/pdf"
        onChange={handleFileChange}
        disabled={loading}
        className="pdf-upload-hidden-input"
        tabIndex={-1}
        aria-hidden="true"
      />

      {/* Drag & Drop Zone */}
      <button
        type="button"
        className={
          'pdf-drop-zone' +
          (isDragOver ? ' pdf-drop-zone--drag-over' : '') +
          (file ? ' pdf-drop-zone--has-file' : '') +
          (loading ? ' pdf-drop-zone--loading' : '')
        }
        onClick={file ? () => triggerBlobDownload(file, file.name) : openFilePicker}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        disabled={loading}
        aria-label={file ? `${file.name} herunterladen` : 'PDF-Datei hochladen'}
      >
        {loading ? (
          <div className="pdf-drop-zone__content">
            <span className="pdf-drop-zone__spinner" aria-hidden="true" />
            <span className="pdf-drop-zone__text">PDF wird gelesen …</span>
          </div>
        ) : file ? (
          <div className="pdf-drop-zone__content">
            <svg className="pdf-drop-zone__icon pdf-drop-zone__icon--file" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
            <span className="pdf-drop-zone__filename">{file.name}</span>
            <span className="pdf-drop-zone__hint">Text übernommen. Klicken zum Herunterladen.</span>
          </div>
        ) : (
          <div className="pdf-drop-zone__content">
            <svg className="pdf-drop-zone__icon" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <span className="pdf-drop-zone__text">PDF hierher ziehen oder klicken</span>
            <span className="pdf-drop-zone__hint">
              Höchstens {MAX_PDF_SIZE_MB} MB und {formatInteger(MAX_CONTEXT_TEXT_LENGTH)} Zeichen Text.
            </span>
          </div>
        )}
      </button>

      {file && (
        <div className="pdf-upload-actions">
          <button type="button" className="secondary-button" onClick={openFilePicker} disabled={disabled || loading}>
            Anderes PDF wählen
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => onExtractedText(undefined)}
            disabled={disabled || loading}
          >
            PDF entfernen
          </button>
        </div>
      )}
    </div>
  );
};
