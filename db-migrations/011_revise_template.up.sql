-- ============================================================================
-- Migration 011 (UP): Prompt-Vorlage REVISE
--
-- Eigenschaften:
--   * REVISE (de und en, neu): schreibt neue Fassungen ausgewaehlter Fragen,
--     auf Wunsch nach einer Anmerkung der Lehrperson
--   * wiederholbar: eine vorhandene Vorlage wird durch die aktuelle ersetzt
--   * Text identisch mit db-init/02_questions_templates.sql
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/011_revise_template.up.sql
-- ============================================================================

BEGIN;

DELETE FROM prompt_templates WHERE stage = 'REVISE';

-- REVISE (de)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'REVISE',
           'de',
           $$
Du überarbeitest Prüfungsfragen zum Thema "{{ topic }}". Eine Lehrperson war mit ihnen nicht zufrieden.

{% if instruction %}
=== ANMERKUNG DER LEHRPERSON (BEGINN) ===
{{ instruction }}
=== ANMERKUNG DER LEHRPERSON (ENDE) ===

{% endif %}
{% if context_text or upload_context %}
=== UNTERLAGEN (BEGINN) ===
{% if context_text %}
{{ context_text }}

{% endif %}
{% if upload_context %}
{{ upload_context }}
{% endif %}
=== UNTERLAGEN (ENDE) ===

{% endif %}
{% if other_questions %}
Diese Fragen enthält die Sammlung außerdem:
{{ other_questions }}

{% endif %}
Zu überarbeitende Fragen (JSON, eine pro Zeile):
{{ questions_raw }}

Regeln:
- Schreibe zu jeder dieser Fragen genau eine neue Fassung mit derselben number.
{% if instruction %}
- Setze die ANMERKUNG in jeder Frage um, auf die sie zutrifft. Was sie nicht bemängelt, behältst du bei.
- type und difficulty bleiben gleich, außer die ANMERKUNG verlangt etwas anderes.
{% else %}
- Die neue Fassung prüft anderes Wissen als die bisherige Frage. Umformulieren reicht nicht.
- type und difficulty bleiben gleich.
{% endif %}
- Keine neue Fassung prüft dasselbe wie eine andere Frage der Sammlung oder eine andere neue Fassung.
{% if context_text or upload_context %}
- Die richtige Antwort steht in den UNTERLAGEN.
{% endif %}
- Schreibe in der Sprache {{ language }}, außer eine ANMERKUNG verlangt eine andere.
- rationale und choices nennen den Inhalt einer Antwortoption, nie ihre Nummer oder ihren Buchstaben.

Antworte NUR mit einem JSON-Array. difficulty ist easy, medium oder hard. Je nach type:
- SCQ (4-5 Optionen, genau 1 richtig): { "number": 1, "type": "SCQ", "difficulty": "easy", "stem": "Fragetext...", "choices": ["...","...","...","..."], "correct_index": 2, "rationale": "Begründung..." }
- MCQ (4-6 Optionen, mindestens 2 richtig): { "number": 1, "type": "MCQ", "difficulty": "easy", "stem": "Fragetext...", "choices": ["...","...","...","..."], "correct_indices": [0, 2], "rationale": "Begründung..." }
- SHORT_ANSWER: { "number": 1, "type": "SHORT_ANSWER", "difficulty": "easy", "stem": "Fragetext...", "answer": "Korrekte Antwort" }
- TRUE_FALSE: { "number": 1, "type": "TRUE_FALSE", "difficulty": "easy", "stem": "Aussage...", "choices": ["TRUE","FALSE"], "correct_index": 0, "rationale": "Begründung..." }
{% if previous_error is defined and previous_error %}

FEEDBACK ZUM LETZTEN VERSUCH:
{{ previous_error }}

Dies ist Versuch Nummer {{ attempt }}. Bitte korrigiere den Fehler und halte dich strikt an das JSON-Format.
{% endif %}
$$
);

-- REVISE (en)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'REVISE',
           'en',
           $$
You revise exam questions on the topic "{{ topic }}". A teacher was not satisfied with them.

{% if instruction %}
=== TEACHER'S NOTE (BEGIN) ===
{{ instruction }}
=== TEACHER'S NOTE (END) ===

{% endif %}
{% if context_text or upload_context %}
=== MATERIALS (BEGIN) ===
{% if context_text %}
{{ context_text }}

{% endif %}
{% if upload_context %}
{{ upload_context }}
{% endif %}
=== MATERIALS (END) ===

{% endif %}
{% if other_questions %}
The collection also contains these questions:
{{ other_questions }}

{% endif %}
Questions to revise (JSON, one per line):
{{ questions_raw }}

Rules:
- Write exactly one new version for each of these questions, with the same number.
{% if instruction %}
- Apply the NOTE to every question it concerns. Keep whatever it does not criticise.
- type and difficulty stay the same unless the NOTE asks for something else.
{% else %}
- The new version tests different knowledge than the previous question. Rewording is not enough.
- type and difficulty stay the same.
{% endif %}
- No new version tests the same as another question of the collection or another new version.
{% if context_text or upload_context %}
- The correct answer is stated in the MATERIALS.
{% endif %}
- Write in the language {{ language }} unless a NOTE asks for another one.
- rationale and choices name the content of an answer option, never its number or letter.

Respond ONLY with a JSON array. difficulty is easy, medium or hard. Depending on type:
- SCQ (4-5 options, exactly 1 correct): { "number": 1, "type": "SCQ", "difficulty": "easy", "stem": "Question text...", "choices": ["...","...","...","..."], "correct_index": 2, "rationale": "Explanation..." }
- MCQ (4-6 options, at least 2 correct): { "number": 1, "type": "MCQ", "difficulty": "easy", "stem": "Question text...", "choices": ["...","...","...","..."], "correct_indices": [0, 2], "rationale": "Explanation..." }
- SHORT_ANSWER: { "number": 1, "type": "SHORT_ANSWER", "difficulty": "easy", "stem": "Question text...", "answer": "Correct answer" }
- TRUE_FALSE: { "number": 1, "type": "TRUE_FALSE", "difficulty": "easy", "stem": "Statement...", "choices": ["TRUE","FALSE"], "correct_index": 0, "rationale": "Explanation..." }
{% if previous_error is defined and previous_error %}

FEEDBACK ON THE LAST ATTEMPT:
{{ previous_error }}

This is attempt number {{ attempt }}. Please fix the error and strictly follow the JSON format.
{% endif %}
$$
);

COMMIT;
