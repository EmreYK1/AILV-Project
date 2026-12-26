// src/components/generate/GenerateForm.tsx
// Darstellung des Generierungsformulars. Logik: useGenerateForm.

import React from 'react';

import {
  QUESTION_TYPE_OPTIONS,
  getQuestionTypeLabel,
} from '../../constants/formConstants';

import type { UseGenerateFormReturn } from '../../hooks/questions/useGenerateForm';
import { focusFirstInvalidField } from '../../utils/focusUtils';

import { AiModelSelect, ErrorBanner, FormSection, PdfUpload } from '../shared';

const DIFFICULTY_FIELDS = [
  {
    id: 'difficulty-easy',
    name: 'difficultyDistribution.easy',
    label: 'Einfach (%)',
    key: 'difficultyEasy',
  },
  {
    id: 'difficulty-medium',
    name: 'difficultyDistribution.medium',
    label: 'Mittel (%)',
    key: 'difficultyMedium',
  },
  {
    id: 'difficulty-hard',
    name: 'difficultyDistribution.hard',
    label: 'Schwer (%)',
    key: 'difficultyHard',
  },
] as const;

interface GenerateFormProps {
  form: UseGenerateFormReturn;
  submitError?: string | null;
  secondaryAction?: React.ReactNode;
}

export const GenerateForm: React.FC<GenerateFormProps> = ({
  form,
  submitError = null,
  secondaryAction,
}) => {
  const {
    formValues,
    courses,
    coursesLoading,
    coursesError,
    reloadCourses,
    toggleCourse,
    clearCourseSelection,
    displayValues,
    errors,
    isLoading: formIsLoading,
    models,
    modelsLoading,
    modelsError,
    selectionError,
    selectionValid,
    reloadModels,
    setProvider,
    setModel,
    handleInputChange,
    handleBlur,
    handleKeyDown,
    handleLanguageChange,
    handleTypeToggle,
    handleSubmit,
    setUploadContext,
  } = form;

  const submitDisabled =
    formIsLoading ||
    coursesLoading ||
    !selectionValid ||
    Object.keys(errors).length > 0;

  const selectedCourseIds = formValues.course_ids ?? [];
  const unavailableCourseIds = selectedCourseIds.filter(
    (id) => !courses.some((course) => course.id === id)
  );

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>): void {
    handleSubmit(event);
    focusFirstInvalidField(event.currentTarget);
  }

  return (
    <div className="card">
      <form className="form form--sections" onSubmit={handleFormSubmit} noValidate>
        <FormSection
          title="Thema"
          description="Je genauer das Thema, desto treffender die Fragen."
        >
          <div className="form-row">
            <label className="form-label" htmlFor="topic">
              Thema *
            </label>
            <input
              id="topic"
              name="topic"
              className={`form-input${errors.topic ? ' form-input--error' : ''}`}
              type="text"
              placeholder="z. B. Einführung in Algorithmen"
              autoComplete="off"
              value={formValues.topic}
              onChange={handleInputChange}
              aria-invalid={Boolean(errors.topic)}
              aria-describedby={errors.topic ? 'topic-error' : undefined}
              required
            />
            {errors.topic && (
              <p id="topic-error" className="form-error-message">
                {errors.topic}
              </p>
            )}
          </div>

          <div className="form-row">
            <p className="form-label">Lehrveranstaltungen (optional)</p>
            <p className="sr-only" aria-live="polite">
              {selectedCourseIds.length === 0
                ? 'Aktuelle Auswahl: Keine LV / Allgemein'
                : `Aktuelle Auswahl: ${selectedCourseIds.length} Lehrveranstaltung(en)`}
            </p>

            {coursesLoading && (
              <p className="form-helper" role="status">Lehrveranstaltungen werden geladen …</p>
            )}
            {coursesError && (
              <>
                <ErrorBanner message={coursesError} />
                <p className="form-helper">
                  Ihre bisherige Auswahl bleibt erhalten. Sie können bewusst ohne LV-Zuordnung fortfahren.
                </p>
                <div className="form-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={reloadCourses}
                    disabled={formIsLoading || coursesLoading}
                  >
                    Erneut laden
                  </button>
                  {selectedCourseIds.length > 0 && (
                    <button type="button" className="secondary-button" onClick={clearCourseSelection} disabled={formIsLoading}>
                      Auswahl löschen und ohne LV fortfahren
                    </button>
                  )}
                </div>
              </>
            )}
            {!coursesLoading && !coursesError && courses.length === 0 && (
              <p className="form-helper">Keine eigenen Lehrveranstaltungen vorhanden – es werden allgemeine Fragen erstellt.</p>
            )}
            {unavailableCourseIds.length > 0 && (
              <div className="form-row" role="status">
                <p className="form-helper">Ausgewählte, nicht mehr verfügbare Lehrveranstaltungen:</p>
                {unavailableCourseIds.map((id) => (
                  <label key={id} className="checkbox-label checkbox-label--checked">
                    <input type="checkbox" checked onChange={() => toggleCourse(id)} disabled={formIsLoading} />
                    <span>{id} (nicht verfügbar) – Auswahl entfernen</span>
                  </label>
                ))}
              </div>
            )}
            {courses.length > 0 && (
              <>
                <div className="checkbox-group" role="group" aria-label="Lehrveranstaltungen">
                  {courses.map((course) => (
                    <label
                      key={course.id}
                      className={`checkbox-label${selectedCourseIds.includes(course.id) ? ' checkbox-label--checked' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedCourseIds.includes(course.id)}
                        onChange={() => toggleCourse(course.id)}
                        disabled={formIsLoading}
                      />
                      <span>{course.name}</span>
                    </label>
                  ))}
                </div>
                <p className="form-helper">Ohne Auswahl werden allgemeine Fragen erstellt.</p>
              </>
            )}
          </div>
        </FormSection>

        <FormSection
          title="Unterlagen"
          description="Optional. Mit Unterlagen stützt sich die KI auf Ihre Inhalte und nennt Belege."
        >
          <PdfUpload extractedText={formValues.uploadContext} onExtractedText={setUploadContext} />

          {formValues.uploadContext && (
            <div className="form-upload-preview">
              <label className="form-label" htmlFor="upload-context-preview">
                Extrahierter Text
              </label>
              <textarea
                id="upload-context-preview"
                className="form-input form-input--readonly"
                readOnly
                rows={5}
                value={formValues.uploadContext}
              />
              <button
                type="button"
                className="secondary-button"
                onClick={() => setUploadContext(undefined)}
                disabled={formIsLoading}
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
                <label className="form-label" htmlFor="contextText">
                  Zusätzlicher Text (optional)
                </label>
                <textarea
                  id="contextText"
                  name="contextText"
                  className={`form-input${errors.contextText ? ' form-input--error' : ''}`}
                  placeholder="Fügen Sie hier relevante Hintergrundinformationen ein …"
                  rows={5}
                  value={formValues.contextText ?? ''}
                  onChange={handleInputChange}
                  aria-invalid={Boolean(errors.contextText)}
                  aria-describedby={errors.contextText ? 'context-text-error' : undefined}
                />
                {errors.contextText && (
                  <p id="context-text-error" className="form-error-message">
                    {errors.contextText}
                  </p>
                )}
                <p className="form-helper">Wird zusätzlich zum PDF oder stattdessen verwendet.</p>
              </div>
            </div>
          </details>
        </FormSection>

        <FormSection title="Fragen" description="Umfang, Art und Schwierigkeit der Fragen.">
          <div className="form-grid form-grid--2">
            <div className="form-row">
              <label className="form-label" htmlFor="count">
                Anzahl Fragen
              </label>
              <input
                id="count"
                name="count"
                className={`form-input${errors.count ? ' form-input--error' : ''}`}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={displayValues.count}
                onChange={handleInputChange}
                onBlur={handleBlur}
                onKeyDown={handleKeyDown}
                aria-invalid={Boolean(errors.count)}
                aria-describedby={errors.count ? 'count-error' : undefined}
              />
              {errors.count && (
                <p id="count-error" className="form-error-message">
                  {errors.count}
                </p>
              )}
            </div>

            <div className="form-row">
              <label className="form-label" htmlFor="language">
                Sprache
              </label>
              <select
                id="language"
                name="language"
                className="form-input"
                value={formValues.language}
                onChange={handleLanguageChange}
              >
                <option value="de">Deutsch</option>
                <option value="en">Englisch</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <p className="form-label" id="question-types-label">
              Fragetypen
            </p>
            <div
              className="checkbox-group"
              role="group"
              aria-labelledby="question-types-label"
              aria-describedby={errors.types ? 'question-types-error' : undefined}
            >
              {QUESTION_TYPE_OPTIONS.map((type) => (
                <label
                  key={type}
                  className={`checkbox-label${formValues.types.includes(type) ? ' checkbox-label--checked' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={formValues.types.includes(type)}
                    onChange={() => handleTypeToggle(type)}
                  />
                  <span>{getQuestionTypeLabel(type)}</span>
                </label>
              ))}
            </div>
            {errors.types && (
              <p id="question-types-error" className="form-error-message">
                {errors.types}
              </p>
            )}
          </div>

          <div className="form-row" role="group" aria-labelledby="difficulty-label">
            <p className="form-label" id="difficulty-label">Schwierigkeitsverteilung</p>
            <div className="form-grid form-grid--3">
              {DIFFICULTY_FIELDS.map(({ id, name, label, key }) => {
                const fieldError = errors[key];
                const hasError = Boolean(fieldError || errors.difficulty);
                const describedBy = [
                  fieldError ? `${id}-error` : '',
                  errors.difficulty ? 'difficulty-distribution-error' : '',
                ].filter(Boolean).join(' ');

                return (
                  <div className="form-group" key={id}>
                    <label className="form-helper" htmlFor={id}>
                      {label}
                    </label>
                    <input
                      id={id}
                      name={name}
                      className={`form-input${hasError ? ' form-input--error' : ''}`}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={displayValues[key]}
                      onChange={handleInputChange}
                      onBlur={handleBlur}
                      onKeyDown={handleKeyDown}
                      aria-invalid={hasError}
                      aria-describedby={describedBy || undefined}
                    />
                    {fieldError && (
                      <p id={`${id}-error`} className="form-error-message">
                        {fieldError}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
            {errors.difficulty ? (
              <p id="difficulty-distribution-error" className="form-error-message">
                {errors.difficulty}
              </p>
            ) : (
              <p className="form-helper">Zusammen müssen die drei Werte 100 % ergeben.</p>
            )}
          </div>
        </FormSection>

        <FormSection title="KI-Modell">
          <AiModelSelect
            models={models}
            modelsLoading={modelsLoading}
            modelsError={modelsError}
            selectionError={selectionError}
            provider={formValues.provider ?? ''}
            model={formValues.model ?? ''}
            disabled={formIsLoading}
            setProvider={setProvider}
            setModel={setModel}
            reloadModels={reloadModels}
          />
        </FormSection>

        <div className="form-section-footer">
          <div className="form-actions">
            <button
              type="submit"
              className="primary-button form-submit-button"
              disabled={submitDisabled}
              aria-busy={formIsLoading}
            >
              {formIsLoading ? 'Wird generiert …' : 'Fragen generieren'}
            </button>
            {secondaryAction}
          </div>
          <ErrorBanner message={submitError} />
        </div>
      </form>
    </div>
  );
};
