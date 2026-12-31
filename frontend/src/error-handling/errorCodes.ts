import { MAX_CONTEXT_TEXT_LENGTH, MAX_PDF_SIZE_MB } from '../constants/formConstants';
import { formatInteger } from '../utils/evaluationFormat';

// Mapping von Backend-Error-Codes zu deutschen UI-Texten.
// Neue Backend-Codes hier eintragen, damit sie automatisch korrekt angezeigt werden.
export const ERROR_CODE_MESSAGES: Record<string, string> = {
  // Auth
  auth_username_exists: 'Dieser Benutzername ist bereits vergeben.',
  auth_email_exists: 'Diese E-Mail-Adresse ist bereits registriert.',
  auth_rate_limited: 'Zu viele Versuche. Bitte warten Sie einige Minuten und versuchen Sie es erneut.',
  auth_invalid_credentials: 'Benutzername oder Passwort sind nicht korrekt.',
  auth_current_password_incorrect: 'Das aktuelle Passwort ist nicht korrekt.',
  auth_password_unchanged: 'Das neue Passwort muss sich vom aktuellen unterscheiden.',
  auth_password_too_long: 'Das Passwort ist zu lang. Erlaubt sind höchstens 72 Zeichen, Umlaute und Emojis zählen mehrfach.',
  auth_password_too_common: 'Dieses Passwort ist zu leicht zu erraten. Bitte wählen Sie ein anderes.',
  auth_email_not_sent: 'Die E-Mail konnte nicht gesendet werden. Bitte versuchen Sie es später erneut.',
  auth_email_already_verified: 'Ihre E-Mail-Adresse ist schon bestätigt.',
  auth_verification_link_invalid: 'Der Link ist ungültig oder abgelaufen.',
  auth_reset_token_invalid: 'Der Link ist ungültig oder abgelaufen. Bitte fordern Sie einen neuen an.',
  auth_reset_token_expired: 'Der Link ist abgelaufen. Bitte fordern Sie einen neuen an.',
  // Validierung
  validation_error: 'Bitte prüfen Sie Ihre Eingaben und versuchen Sie es erneut.',
  context_text_too_long: `Der Kontexttext ist zu lang. Bitte auf maximal ${formatInteger(MAX_CONTEXT_TEXT_LENGTH)} Zeichen kürzen.`,
  upload_invalid_type: 'Nur PDF-Dateien sind erlaubt.',
  upload_file_too_large: `Diese Datei ist zu groß. Erlaubt sind höchstens ${MAX_PDF_SIZE_MB} MB. Bitte laden Sie eine kleinere Datei hoch.`,
  upload_text_too_long: `Dieses PDF enthält zu viel Text. Erlaubt sind höchstens ${formatInteger(MAX_CONTEXT_TEXT_LENGTH)} Zeichen. Bitte laden Sie nur den passenden Teil hoch, zum Beispiel ein einzelnes Kapitel.`,
  upload_no_text: 'In diesem PDF wurde kein Text gefunden. Eingescannte Seiten können nicht gelesen werden.',
  pdf_encrypted: 'Dieses PDF ist mit einem Passwort geschützt. Bitte laden Sie eine ungeschützte Datei hoch.',
  pdf_extraction_error: 'Dieses PDF konnte nicht gelesen werden. Möglicherweise ist die Datei beschädigt.',
  // Archiv
  archive_not_found: 'Keine archivierten Fragen zu diesem Thema gefunden.',
  archive_service_error: 'Archiv konnte nicht geladen werden. Bitte später erneut versuchen.',
  // KI/Generierung
  llm_api_error: 'Der KI-Dienst ist momentan nicht verfügbar. Bitte später erneut versuchen.',
  llm_invalid_json: 'Die KI-Antwort konnte nicht verarbeitet werden. Bitte versuchen Sie es erneut.',
  invalid_skeleton: 'Die KI-Antwort hatte ein unerwartetes Format. Bitte versuchen Sie es erneut.',
  invalid_content: 'Die Fragen konnten nicht erstellt werden. Bitte versuchen Sie es erneut.',
  invalid_improved_content: 'Die Fragen konnten nicht verbessert werden. Bitte versuchen Sie es erneut.',
  invalid_slide_outline: 'Die erzeugte Folienstruktur ist ungültig. Bitte versuchen Sie es erneut.',
  invalid_slides_content: 'Der erzeugte Folieninhalt ist ungültig. Bitte versuchen Sie es erneut.',
  invalid_slides_improved_content:
    'Die verbesserte Folienversion ist ungültig. Bitte versuchen Sie es erneut.',
  // Finalisierung
  question_invalid: 'Mindestens eine Frage ist unvollständig. Bitte prüfen Sie Fragetext, Antworten und Lösung.',
  finalize_state_error: 'Speichern ist aktuell nicht möglich. Bitte versuchen Sie es erneut.',
};
