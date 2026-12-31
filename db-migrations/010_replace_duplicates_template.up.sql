-- ============================================================================
-- Migration 010 (UP): Prompt-Vorlagen fuer grosse Auftraege
--
-- Eigenschaften:
--   * SKELETON (de und en): nennt neben den Prozenten die genaue Anzahl je Schwierigkeit
--   * DEDUPLICATE (de und en): sucht nur noch die doppelten Fragen
--   * REPLACE_DUPLICATES (de und en, neu): schreibt den Ersatz in Paketen
--   * wiederholbar: vorhandene Vorlagen werden durch die aktuellen ersetzt
--   * Text identisch mit db-init/02_questions_templates.sql
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/010_replace_duplicates_template.up.sql
-- ============================================================================

BEGIN;

DELETE FROM prompt_templates WHERE stage IN ('SKELETON', 'DEDUPLICATE', 'REPLACE_DUPLICATES');

-- SKELETON (de)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'SKELETON',
           'de',
           $$
               Erstelle ein Gerüst für {{count}} Prüfungsfragen zum Thema "{{topic}}".

Gib für jede Frage nur folgende Informationen an:
- type (einer der folgenden: {{types}})
  - SCQ = Single Choice Question (genau 1 richtige Antwort)
  - MCQ = Multiple Choice Question / Multiple Response (mehrere richtige Antworten)
  - SHORT_ANSWER = Kurzantwort (Freitext)
  - TRUE_FALSE = Wahr/Falsch
- difficulty (easy, medium oder hard), entsprechend der Verteilung:
  easy: {{difficulty_distribution.easy}}%
  medium: {{difficulty_distribution.medium}}%
  hard: {{difficulty_distribution.hard}}%
  Das sind genau: {{difficulty_counts}}

Keine vollständigen Fragen erzeugen, nur ein Strukturgerüst!
Antwortformat: JSON-Array mit Objekten der Form:
{ "type": "SCQ", "difficulty": "easy"}

Sprache: {{language}}.

{% if previous_error is defined and previous_error %}
FEEDBACK ZUM LETZTEN VERSUCH:

{{ previous_error }}

Dies ist Versuch Nummer {{ attempt }}.
Bitte korrigiere den Fehler und halte dich strikt an das JSON-Format.
{% endif %}
$$
);

-- SKELETON (en)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'SKELETON',
           'en',
           $$
               Create a skeleton for {{count}} exam questions on the topic "{{topic}}".

For each question, provide only the following information:
- type (one of the following: {{types}})
  - SCQ = Single Choice Question (exactly 1 correct answer)
  - MCQ = Multiple Choice Question / Multiple Response (multiple correct answers)
  - SHORT_ANSWER = Short answer (free text)
  - TRUE_FALSE = True/False
- difficulty (easy, medium or hard), according to the distribution:
  easy: {{difficulty_distribution.easy}}%
  medium: {{difficulty_distribution.medium}}%
  hard: {{difficulty_distribution.hard}}%
  That is exactly: {{difficulty_counts}}

Do not generate complete questions, only a structural skeleton!
           Response format: JSON array with objects of the form:
       { "type": "SCQ", "difficulty": "easy"}

Language: {{language}}.

{% if previous_error is defined and previous_error %}
FEEDBACK:
{{ previous_error }}

Attempt {{ attempt }} – please fix the issue.
{% endif %}
$$
);

-- DEDUPLICATE (de)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'DEDUPLICATE',
           'de',
           $$
Du suchst in einer Fragensammlung zum Thema "{{ topic }}" nach doppelten Fragen.

Alle Fragen (JSON, eine pro Zeile):
{{ questions_raw }}

Gehe die Fragen der Reihe nach durch. Notiere zu jeder in "knowledge" in höchstens acht Wörtern, welches Wissen sie abfragt.
Fragt sie dasselbe Wissen ab wie eine frühere Frage, auch anders formuliert oder mit anderem Fragetyp, nenne deren Nummer in "duplicate_of", sonst null. Fragen zum selben Begriff, die Verschiedenes abfragen, sind nicht doppelt.

Antworte NUR mit einem JSON-Array, das alle Fragen enthält:
[{ "number": 1, "knowledge": "...", "duplicate_of": null }, ...]
{% if previous_error is defined and previous_error %}

FEEDBACK ZUM LETZTEN VERSUCH:
{{ previous_error }}

Dies ist Versuch Nummer {{ attempt }}. Bitte korrigiere den Fehler und halte dich strikt an das JSON-Format.
{% endif %}
$$
);

-- DEDUPLICATE (en)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'DEDUPLICATE',
           'en',
           $$
You look for duplicate questions in a collection of exam questions on the topic "{{ topic }}".

All questions (JSON, one per line):
{{ questions_raw }}

Go through the questions in order. For each one, note in "knowledge" in at most eight words which knowledge it tests.
If it tests the same knowledge as an earlier question, even if worded differently or with another question type, give the number of that question in "duplicate_of", otherwise null. Questions about the same term that test different things are not duplicates.

Respond ONLY with a JSON array that contains all questions:
[{ "number": 1, "knowledge": "...", "duplicate_of": null }, ...]
{% if previous_error is defined and previous_error %}

FEEDBACK ON THE LAST ATTEMPT:
{{ previous_error }}

This is attempt number {{ attempt }}. Please fix the error and strictly follow the JSON format.
{% endif %}
$$
);

-- REPLACE_DUPLICATES (de)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'REPLACE_DUPLICATES',
           'de',
           $$
Du schreibst neue Prüfungsfragen zum Thema "{{ topic }}". Sie ersetzen doppelte Fragen einer Sammlung.

Dieses Wissen fragt die Sammlung schon ab:
{{ covered_knowledge }}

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
Schreibe für jede dieser Vorgaben eine Frage (JSON, eine pro Zeile):
{{ questions_raw }}

Regeln:
- Jede Frage prüft Wissen, das oben nicht vorkommt und auch von keiner anderen neuen Frage geprüft wird. Sind die naheliegenden Themen vergeben, nimm speziellere.
- number, type und difficulty stammen aus der Vorgabe.
{% if context_text or upload_context %}
- Die richtige Antwort steht in den UNTERLAGEN. Enthalten sie nichts mehr, das noch nicht abgefragt wird, lass die Vorgabe aus.
{% endif %}
- Schreibe in der Sprache: {{ language }}
- rationale und choices nennen den Inhalt einer Antwortoption, nie ihre Nummer oder ihren Buchstaben.

Antworte NUR mit einem JSON-Array. "knowledge" nennt in höchstens acht Wörtern, welches Wissen die Frage prüft. Je nach type:
- SCQ (4-5 Optionen, genau 1 richtig): { "number": 1, "knowledge": "...", "type": "SCQ", "stem": "Fragetext...", "choices": ["...","...","...","..."], "correct_index": 2, "rationale": "Begründung..." }
- MCQ (4-6 Optionen, mindestens 2 richtig): { "number": 1, "knowledge": "...", "type": "MCQ", "stem": "Fragetext...", "choices": ["...","...","...","..."], "correct_indices": [0, 2], "rationale": "Begründung..." }
- SHORT_ANSWER: { "number": 1, "knowledge": "...", "type": "SHORT_ANSWER", "stem": "Fragetext...", "answer": "Korrekte Antwort" }
- TRUE_FALSE: { "number": 1, "knowledge": "...", "type": "TRUE_FALSE", "stem": "Aussage...", "choices": ["TRUE","FALSE"], "correct_index": 0, "rationale": "Begründung..." }
{% if previous_error is defined and previous_error %}

FEEDBACK ZUM LETZTEN VERSUCH:
{{ previous_error }}

Dies ist Versuch Nummer {{ attempt }}. Bitte korrigiere den Fehler und halte dich strikt an das JSON-Format.
{% endif %}
$$
);

-- REPLACE_DUPLICATES (en)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'REPLACE_DUPLICATES',
           'en',
           $$
You write new exam questions on the topic "{{ topic }}". They replace duplicate questions of a collection.

The collection already tests this knowledge:
{{ covered_knowledge }}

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
Write one question for each of these specifications (JSON, one per line):
{{ questions_raw }}

Rules:
- Each question tests knowledge that is not listed above and that no other new question tests. If the obvious topics are taken, choose more specific ones.
- number, type and difficulty come from the specification.
{% if context_text or upload_context %}
- The correct answer is stated in the MATERIALS. If they contain nothing more that is not tested yet, leave the specification out.
{% endif %}
- Write in the language: {{ language }}
- rationale and choices name the content of an answer option, never its number or letter.

Respond ONLY with a JSON array. "knowledge" states in at most eight words which knowledge the question tests. Depending on type:
- SCQ (4-5 options, exactly 1 correct): { "number": 1, "knowledge": "...", "type": "SCQ", "stem": "Question text...", "choices": ["...","...","...","..."], "correct_index": 2, "rationale": "Explanation..." }
- MCQ (4-6 options, at least 2 correct): { "number": 1, "knowledge": "...", "type": "MCQ", "stem": "Question text...", "choices": ["...","...","...","..."], "correct_indices": [0, 2], "rationale": "Explanation..." }
- SHORT_ANSWER: { "number": 1, "knowledge": "...", "type": "SHORT_ANSWER", "stem": "Question text...", "answer": "Correct answer" }
- TRUE_FALSE: { "number": 1, "knowledge": "...", "type": "TRUE_FALSE", "stem": "Statement...", "choices": ["TRUE","FALSE"], "correct_index": 0, "rationale": "Explanation..." }
{% if previous_error is defined and previous_error %}

FEEDBACK ON THE LAST ATTEMPT:
{{ previous_error }}

This is attempt number {{ attempt }}. Please fix the error and strictly follow the JSON format.
{% endif %}
$$
);

COMMIT;
