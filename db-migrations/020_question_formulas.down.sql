-- ============================================================================
-- Migration 020 (DOWN): Ruecknahme von 020_question_formulas.up.sql
--
-- Eigenschaften:
--   * entfernt die Regel fuer Formeln aus den Prompt-Vorlagen der Fragen
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/020_question_formulas.down.sql
-- ============================================================================

BEGIN;

UPDATE prompt_templates
SET template = replace(template, E'\n' || '- Formeln stehen in LaTeX zwischen einfachen Dollarzeichen, auch in choices, answer und rationale, zum Beispiel "$\\frac{a}{b}$". Im JSON jeden Backslash verdoppeln. Text und Geldbeträge gehören nicht zwischen Dollarzeichen.', '')
WHERE stage IN ('CONTENT', 'IMPROVE', 'REPLACE_DUPLICATES', 'REVISE') AND language = 'de';

UPDATE prompt_templates
SET template = replace(template, E'\n' || '- Formulas are written in LaTeX between single dollar signs, also in choices, answer and rationale, for example "$\\frac{a}{b}$". Double every backslash in the JSON. Text and amounts of money do not belong between dollar signs.', '')
WHERE stage IN ('CONTENT', 'IMPROVE', 'REPLACE_DUPLICATES', 'REVISE') AND language = 'en';

COMMIT;
