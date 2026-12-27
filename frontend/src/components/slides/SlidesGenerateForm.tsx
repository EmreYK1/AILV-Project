// src/components/SlidesGenerateForm.tsx
// Darstellung des Folien-Generierungsformulars. Logik: useSlidesGenerateForm.

import React from 'react';
import { MAX_SLIDE_COUNT, MIN_SLIDE_COUNT } from '../../constants/formConstants';
import type { UseSlidesGenerateFormReturn } from '../../hooks/slides/useSlidesGenerateForm';
import { focusFirstInvalidField } from '../../utils/focusUtils';
import { CourseSelect } from '../courses';
import { AiModelSelect, ErrorBanner, FormSection, PdfUpload } from '../shared';

interface SlidesGenerateFormProps {
  form: UseSlidesGenerateFormReturn;
  secondaryAction?: React.ReactNode;
}

export const SlidesGenerateForm: React.FC<SlidesGenerateFormProps> = ({ form, secondaryAction }) => {
  const {
    formValues,
    errors,
    submitError,
    isSubmitting,
    hasValidationErrors,
    handleInputChange,
    handleBlur,
    handleSubmit,
    setUploadContext,
    setCourseIds,
    generationModels,
  } = form;

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>): void {
    void handleSubmit(event);
    focusFirstInvalidField(event.currentTarget);
  }

  return (
    <div className="card">
      <form className="form form--sections" onSubmit={handleFormSubmit} noValidate>
        <FormSection title="Thema" description="Je genauer das Thema, desto treffender die Folien.">
          <div className="form-row">
            <label className="form-label" htmlFor="slides-topic">
              Thema *
            </label>
            <input
              id="slides-topic"
              name="topic"
              className={`form-input${errors.topic ? ' form-input--error' : ''}`}
              type="text"
              placeholder="z. B. Neuronale Netze – Grundlagen"
              autoComplete="off"
              value={formValues.topic}
              onChange={handleInputChange}
              onBlur={handleBlur}
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.topic)}
              aria-describedby={errors.topic ? 'slides-topic-error' : undefined}
              required
            />
            {errors.topic && (
              <p id="slides-topic-error" className="form-error-message">
                {errors.topic}
              </p>
            )}
          </div>

          <CourseSelect
            selectedIds={formValues.courseIds}
            onChange={setCourseIds}
            hint="Wird beim Speichern der Folien vorgeschlagen."
            disabled={isSubmitting}
          />
        </FormSection>

        <FormSection
          title="Unterlagen"
          description="Optional. Mit Unterlagen stützt sich die KI auf Ihre Inhalte."
        >
          <PdfUpload extractedText={formValues.uploadContext} onExtractedText={setUploadContext} />

          {formValues.uploadContext && (
            <div className="form-upload-preview">
              <label className="form-label" htmlFor="slides-upload-context-preview">
                Extrahierter Text
              </label>
              <textarea
                id="slides-upload-context-preview"
                className="form-input form-input--readonly"
                readOnly
                rows={5}
                value={formValues.uploadContext}
              />
              <button
                type="button"
                className="secondary-button"
                onClick={() => setUploadContext(undefined)}
                disabled={isSubmitting}
              >
                PDF-Kontext entfernen
              </button>
            </div>
          )}

          {/* Öffnet sich von selbst, wenn dort ein Fehler steht */}
          <details className="form-advanced" open={Boolean(errors.contextText)}>
            <summary className="form-advanced-summary">
              Eigenen Text ergänzen
              {errors.contextText && <span className="form-advanced-warning">Bitte prüfen</span>}
            </summary>
            <div className="form-advanced-body">
              <div className="form-row">
                <label className="form-label" htmlFor="slides-context-text">
                  Zusätzlicher Text (optional)
                </label>
                <textarea
                  id="slides-context-text"
                  name="contextText"
                  className={`form-input${errors.contextText ? ' form-input--error' : ''}`}
                  placeholder="Fügen Sie hier relevante Hintergrundinformationen ein …"
                  rows={5}
                  value={formValues.contextText}
                  onChange={handleInputChange}
                  onBlur={handleBlur}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(errors.contextText)}
                  aria-describedby={errors.contextText ? 'slides-context-text-error' : undefined}
                />
                {errors.contextText && (
                  <p id="slides-context-text-error" className="form-error-message">
                    {errors.contextText}
                  </p>
                )}
                <p className="form-helper">Wird zusätzlich zum PDF oder stattdessen verwendet.</p>
              </div>
            </div>
          </details>
        </FormSection>

        <FormSection title="Folien" description="Umfang, Sprache und Form der Inhalte.">
          <div className="form-grid form-grid--3 form-grid--stack">
            <div className="form-row">
              <label className="form-label" htmlFor="slides-slide-count">
                Anzahl Folien *
              </label>
              <input
                id="slides-slide-count"
                name="slideCount"
                className={`form-input${errors.slideCount ? ' form-input--error' : ''}`}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="10"
                value={formValues.slideCount}
                onChange={handleInputChange}
                onBlur={handleBlur}
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.slideCount)}
                aria-describedby={errors.slideCount ? 'slides-slide-count-error' : 'slides-slide-count-hint'}
                required
              />
              {errors.slideCount ? (
                <p id="slides-slide-count-error" className="form-error-message">
                  {errors.slideCount}
                </p>
              ) : (
                <p id="slides-slide-count-hint" className="form-helper">{MIN_SLIDE_COUNT} bis {MAX_SLIDE_COUNT}</p>
              )}
            </div>

            <div className="form-row">
              <label className="form-label" htmlFor="slides-language">
                Sprache
              </label>
              <select
                id="slides-language"
                name="language"
                className={`form-input${errors.language ? ' form-input--error' : ''}`}
                value={formValues.language}
                onChange={handleInputChange}
                onBlur={handleBlur}
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.language)}
              >
                <option value="de">Deutsch</option>
                <option value="en">Englisch</option>
              </select>
              {errors.language && (
                <p className="form-error-message">{errors.language}</p>
              )}
            </div>

            <div className="form-row">
              <label className="form-label" htmlFor="slides-content-mode">
                Inhaltsmodus
              </label>
              <select
                id="slides-content-mode"
                name="contentMode"
                className="form-input"
                value={formValues.contentMode}
                onChange={handleInputChange}
                onBlur={handleBlur}
                disabled={isSubmitting}
              >
                <option value="bullets">Stichpunkte</option>
                <option value="freetext">Freitext</option>
              </select>
            </div>
          </div>
        </FormSection>

        <FormSection title="KI-Modell">
          <AiModelSelect
            models={generationModels.models}
            modelsLoading={generationModels.modelsLoading}
            modelsError={generationModels.modelsError}
            selectionError={generationModels.selectionError}
            provider={formValues.provider}
            model={formValues.model}
            disabled={isSubmitting}
            setProvider={generationModels.setProvider}
            setModel={generationModels.setModel}
            reloadModels={generationModels.reloadModels}
            idPrefix="slides-"
          />
        </FormSection>

        <div className="form-section-footer">
          <div className="form-actions">
            <button
              type="submit"
              className="primary-button form-submit-button"
              disabled={isSubmitting || hasValidationErrors || !generationModels.selectionValid}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? (
                <span className="form-submit-button__loading">
                  <span className="form-button-spinner" aria-hidden="true" />
                  Folien werden generiert …
                </span>
              ) : (
                'Folien generieren'
              )}
            </button>
            {secondaryAction}
          </div>
          <ErrorBanner message={submitError} />
        </div>
      </form>
    </div>
  );
};
