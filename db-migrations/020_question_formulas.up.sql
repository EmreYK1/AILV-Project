-- ============================================================================
-- Migration 020 (UP): Formeln in Fragen
--
-- Eigenschaften:
--   * Prompt-Vorlagen der Fragen (de, en): Formeln in LaTeX zwischen Dollarzeichen
--   * wiederholbar, setzt 011 voraus
--   * Text identisch mit db-init/02_questions_templates.sql
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/020_question_formulas.up.sql
-- ============================================================================

BEGIN;

UPDATE prompt_templates
SET template = replace(template, '- difficulty beachten (Komplexität & Umfang)', '- difficulty beachten (Komplexität & Umfang)
- Formeln stehen in LaTeX zwischen einfachen Dollarzeichen, auch in choices, answer und rationale, zum Beispiel "$\\frac{a}{b}$". Im JSON jeden Backslash verdoppeln. Text und Geldbeträge gehören nicht zwischen Dollarzeichen.')
WHERE stage IN ('CONTENT') AND language = 'de' AND position('- Formeln stehen in LaTeX zwischen einfachen Dollarzeichen, auch in choices, answer und rationale, zum Beispiel "$\\frac{a}{b}$". Im JSON jeden Backslash verdoppeln. Text und Geldbeträge gehören nicht zwischen Dollarzeichen.' IN template) = 0;

UPDATE prompt_templates
SET template = replace(template, '- Fachterminologie korrekt und konsistent', '- Fachterminologie korrekt und konsistent
- Formeln stehen in LaTeX zwischen einfachen Dollarzeichen, auch in choices, answer und rationale, zum Beispiel "$\\frac{a}{b}$". Im JSON jeden Backslash verdoppeln. Text und Geldbeträge gehören nicht zwischen Dollarzeichen.')
WHERE stage IN ('IMPROVE') AND language = 'de' AND position('- Formeln stehen in LaTeX zwischen einfachen Dollarzeichen, auch in choices, answer und rationale, zum Beispiel "$\\frac{a}{b}$". Im JSON jeden Backslash verdoppeln. Text und Geldbeträge gehören nicht zwischen Dollarzeichen.' IN template) = 0;

UPDATE prompt_templates
SET template = replace(template, '- rationale und choices nennen den Inhalt einer Antwortoption, nie ihre Nummer oder ihren Buchstaben.', '- rationale und choices nennen den Inhalt einer Antwortoption, nie ihre Nummer oder ihren Buchstaben.
- Formeln stehen in LaTeX zwischen einfachen Dollarzeichen, auch in choices, answer und rationale, zum Beispiel "$\\frac{a}{b}$". Im JSON jeden Backslash verdoppeln. Text und Geldbeträge gehören nicht zwischen Dollarzeichen.')
WHERE stage IN ('REPLACE_DUPLICATES', 'REVISE') AND language = 'de' AND position('- Formeln stehen in LaTeX zwischen einfachen Dollarzeichen, auch in choices, answer und rationale, zum Beispiel "$\\frac{a}{b}$". Im JSON jeden Backslash verdoppeln. Text und Geldbeträge gehören nicht zwischen Dollarzeichen.' IN template) = 0;

UPDATE prompt_templates
SET template = replace(template, '- Consider difficulty (complexity & scope)', '- Consider difficulty (complexity & scope)
- Formulas are written in LaTeX between single dollar signs, also in choices, answer and rationale, for example "$\\frac{a}{b}$". Double every backslash in the JSON. Text and amounts of money do not belong between dollar signs.')
WHERE stage IN ('CONTENT') AND language = 'en' AND position('- Formulas are written in LaTeX between single dollar signs, also in choices, answer and rationale, for example "$\\frac{a}{b}$". Double every backslash in the JSON. Text and amounts of money do not belong between dollar signs.' IN template) = 0;

UPDATE prompt_templates
SET template = replace(template, '- correct and consistent terminology', '- correct and consistent terminology
- Formulas are written in LaTeX between single dollar signs, also in choices, answer and rationale, for example "$\\frac{a}{b}$". Double every backslash in the JSON. Text and amounts of money do not belong between dollar signs.')
WHERE stage IN ('IMPROVE') AND language = 'en' AND position('- Formulas are written in LaTeX between single dollar signs, also in choices, answer and rationale, for example "$\\frac{a}{b}$". Double every backslash in the JSON. Text and amounts of money do not belong between dollar signs.' IN template) = 0;

UPDATE prompt_templates
SET template = replace(template, '- rationale and choices name the content of an answer option, never its number or letter.', '- rationale and choices name the content of an answer option, never its number or letter.
- Formulas are written in LaTeX between single dollar signs, also in choices, answer and rationale, for example "$\\frac{a}{b}$". Double every backslash in the JSON. Text and amounts of money do not belong between dollar signs.')
WHERE stage IN ('REPLACE_DUPLICATES', 'REVISE') AND language = 'en' AND position('- Formulas are written in LaTeX between single dollar signs, also in choices, answer and rationale, for example "$\\frac{a}{b}$". Double every backslash in the JSON. Text and amounts of money do not belong between dollar signs.' IN template) = 0;

COMMIT;
