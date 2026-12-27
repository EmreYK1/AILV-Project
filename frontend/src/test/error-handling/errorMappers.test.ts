import { describe, expect, it } from 'vitest';
import { ApiError } from '../../error-handling/AppErrors';
import { getCourseAssignmentErrorMessage, getUserFriendlyMessage } from '../../error-handling/errorMappers';

describe('errorMappers', () => {
  it('meldet 413 von nginx als überschrittene Dateigröße', () => {
    expect(getUserFriendlyMessage(new ApiError('Request Entity Too Large', 413))).toBe(
      'Diese Datei ist zu groß. Erlaubt sind höchstens 20 MB. Bitte laden Sie eine kleinere Datei hoch.',
    );
  });

  it('zeigt bei einer LV-Zuordnung keine unübersetzten Backend-Texte', () => {
    expect(getCourseAssignmentErrorMessage(new ApiError('Course not found', 404))).toContain('gelöscht');
    expect(getCourseAssignmentErrorMessage(new ApiError('Internal error', 500))).toBe(
      'Die LV-Zuordnung konnte nicht gespeichert werden: Ein Serverfehler ist aufgetreten. Bitte versuchen Sie es später erneut.',
    );
  });

  it('mappt invalid_slide_outline auf eine nutzerfreundliche Meldung', () => {
    const error = new ApiError('backend detail', 422, 'invalid_slide_outline');

    expect(getUserFriendlyMessage(error)).toBe(
      'Die erzeugte Folienstruktur ist ungültig. Bitte versuchen Sie es erneut.',
    );
  });

  it('mappt invalid_slides_content auf eine nutzerfreundliche Meldung', () => {
    const error = new ApiError('backend detail', 422, 'invalid_slides_content');

    expect(getUserFriendlyMessage(error)).toBe(
      'Der erzeugte Folieninhalt ist ungültig. Bitte versuchen Sie es erneut.',
    );
  });

  it('mappt invalid_slides_improved_content auf eine nutzerfreundliche Meldung', () => {
    const error = new ApiError('backend detail', 422, 'invalid_slides_improved_content');

    expect(getUserFriendlyMessage(error)).toBe(
      'Die verbesserte Folienversion ist ungültig. Bitte versuchen Sie es erneut.',
    );
  });
});
