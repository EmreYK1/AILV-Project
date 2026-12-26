-- ============================================================================
-- Migration 008 (DOWN): Ruecknahme von 008_shuffled_choices.up.sql
--
-- Entfernt nur die Ergaenzungen in der Vorlage CONTENT (de und en).
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/008_shuffled_choices.down.sql
-- ============================================================================

BEGIN;

UPDATE prompt_templates
SET template = replace(replace(template,
    'Regeln:
- rationale und choices nennen den Inhalt einer Antwortoption, nie ihre Nummer oder ihren Buchstaben. Die Reihenfolge der Optionen wird später gemischt.',
    'Regeln:'),
    'Beide Aussagen sind korrekt, weil...', 'A und C sind korrekt, weil...')
WHERE stage = 'CONTENT' AND language = 'de';

UPDATE prompt_templates
SET template = replace(replace(template,
    'Rules:
- rationale and choices name the content of an answer option, never its number or letter. The order of the options is shuffled later.',
    'Rules:'),
    'Both statements are correct because...', 'A and C are correct because...')
WHERE stage = 'CONTENT' AND language = 'en';

COMMIT;
