-- ============================================================================
-- Migration 008 (UP): Antworten mischen
--
-- Eigenschaften:
--   * CONTENT (de und en): Begruendungen nennen den Inhalt einer Antwort statt
--     ihrer Position, weil die Antworten nach der Generierung gemischt werden
--   * wiederholbar: bereits ergaenzte Vorlagen bleiben unveraendert
--   * Text identisch mit db-init/02_questions_templates.sql
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/008_shuffled_choices.up.sql
-- ============================================================================

BEGIN;

UPDATE prompt_templates
SET template = replace(replace(template,
    'Regeln:',
    'Regeln:
- rationale und choices nennen den Inhalt einer Antwortoption, nie ihre Nummer oder ihren Buchstaben. Die Reihenfolge der Optionen wird später gemischt.'),
    'A und C sind korrekt, weil...', 'Beide Aussagen sind korrekt, weil...')
WHERE stage = 'CONTENT' AND language = 'de' AND template NOT LIKE '%rationale und choices nennen den Inhalt%';

UPDATE prompt_templates
SET template = replace(replace(template,
    'Rules:',
    'Rules:
- rationale and choices name the content of an answer option, never its number or letter. The order of the options is shuffled later.'),
    'A and C are correct because...', 'Both statements are correct because...')
WHERE stage = 'CONTENT' AND language = 'en' AND template NOT LIKE '%rationale and choices name the content%';

COMMIT;
