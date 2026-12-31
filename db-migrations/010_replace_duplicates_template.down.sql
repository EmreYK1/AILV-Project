-- ============================================================================
-- Migration 010 (DOWN): Prompt-Vorlagen fuer grosse Auftraege
--
-- Eigenschaften:
--   * stellt SKELETON und DEDUPLICATE im Stand von Migration 009 wieder her
--   * entfernt REPLACE_DUPLICATES
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/010_replace_duplicates_template.down.sql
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
Du prüfst eine Fragensammlung zum Thema "{{ topic }}" auf doppelte Fragen und ersetzt sie.

Alle Fragen (JSON, eine pro Zeile):
{{ questions_raw }}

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
Vorgehen:
1. Notiere zu jeder Frage in "tested" in höchstens acht Wörtern, welches Wissen sie abfragt. Dasselbe Wissen bekommt denselben Text.
2. Vergleiche diese Notizen. Eine Frage ist doppelt, wenn sie dasselbe Wissen abfragt wie eine frühere Frage, auch wenn sie anders formuliert ist oder einen anderen Fragetyp hat. Fragen zum selben Begriff, die Verschiedenes abfragen, sind nicht doppelt.
3. Schreibe für jede doppelte Frage eine neue Frage als Ersatz. Die frühere Frage bleibt. Alle anderen Fragen bleiben unverändert und kommen nicht in "replacements" vor.

Regeln für den Ersatz:
- Er fragt einen Aspekt ab, der noch in keiner anderen Frage vorkommt, auch nicht in einem anderen Ersatz.
- type und difficulty sind dieselben wie bei der ersetzten Frage.
{% if context_text or upload_context %}
- Die richtige Antwort steht in den UNTERLAGEN. Enthalten sie keine weitere Angabe, die noch nicht abgefragt wird, lass die doppelte Frage ohne Ersatz.
{% endif %}
- Schreibe in der Sprache: {{ language }}
- rationale und choices nennen den Inhalt einer Antwortoption, nie ihre Nummer oder ihren Buchstaben.

Antworte NUR mit einem JSON-Objekt:
{ "tested": [{ "number": 1, "knowledge": "..." }, ...], "replacements": [...] }
"tested" enthält alle Fragen, "replacements" nur die Ersatzfragen. Dort ist "number" die Nummer der ersetzten Frage und "duplicate_of" die Nummer der früheren Frage. Je nach type:
- SCQ (4-5 Optionen, genau 1 richtig): { "number": 12, "duplicate_of": 3, "type": "SCQ", "stem": "Fragetext...", "choices": ["...","...","...","..."], "correct_index": 2, "rationale": "Begründung..." }
- MCQ (4-6 Optionen, mindestens 2 richtig): { "number": 12, "duplicate_of": 3, "type": "MCQ", "stem": "Fragetext...", "choices": ["...","...","...","..."], "correct_indices": [0, 2], "rationale": "Begründung..." }
- SHORT_ANSWER: { "number": 12, "duplicate_of": 3, "type": "SHORT_ANSWER", "stem": "Fragetext...", "answer": "Korrekte Antwort" }
- TRUE_FALSE: { "number": 12, "duplicate_of": 3, "type": "TRUE_FALSE", "stem": "Aussage...", "choices": ["TRUE","FALSE"], "correct_index": 0, "rationale": "Begründung..." }
Gibt es keine doppelten Fragen, ist "replacements" [].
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
You check a collection of exam questions on the topic "{{ topic }}" for duplicates and replace them.

All questions (JSON, one per line):
{{ questions_raw }}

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
Procedure:
1. For each question, note in "tested" in at most eight words which knowledge it tests. The same knowledge gets the same text.
2. Compare these notes. A question is a duplicate if it tests the same knowledge as an earlier question, even if it is worded differently or has another question type. Questions about the same term that test different things are not duplicates.
3. Write a new question as a replacement for each duplicate. The earlier question stays. All other questions stay unchanged and do not appear in "replacements".

Rules for the replacement:
- It covers an aspect that no other question covers yet, including the other replacements.
- type and difficulty are the same as those of the replaced question.
{% if context_text or upload_context %}
- The correct answer is stated in the MATERIALS. If they contain no further detail that is not tested yet, leave the duplicate without a replacement.
{% endif %}
- Write in the language: {{ language }}
- rationale and choices name the content of an answer option, never its number or letter.

Respond ONLY with a JSON object:
{ "tested": [{ "number": 1, "knowledge": "..." }, ...], "replacements": [...] }
"tested" contains all questions, "replacements" only the replacements. There, "number" is the number of the replaced question and "duplicate_of" the number of the earlier question. Depending on type:
- SCQ (4-5 options, exactly 1 correct): { "number": 12, "duplicate_of": 3, "type": "SCQ", "stem": "Question text...", "choices": ["...","...","...","..."], "correct_index": 2, "rationale": "Explanation..." }
- MCQ (4-6 options, at least 2 correct): { "number": 12, "duplicate_of": 3, "type": "MCQ", "stem": "Question text...", "choices": ["...","...","...","..."], "correct_indices": [0, 2], "rationale": "Explanation..." }
- SHORT_ANSWER: { "number": 12, "duplicate_of": 3, "type": "SHORT_ANSWER", "stem": "Question text...", "answer": "Correct answer" }
- TRUE_FALSE: { "number": 12, "duplicate_of": 3, "type": "TRUE_FALSE", "stem": "Statement...", "choices": ["TRUE","FALSE"], "correct_index": 0, "rationale": "Explanation..." }
If there are no duplicates, "replacements" is [].
{% if previous_error is defined and previous_error %}

FEEDBACK ON THE LAST ATTEMPT:
{{ previous_error }}

This is attempt number {{ attempt }}. Please fix the error and strictly follow the JSON format.
{% endif %}
$$
);

COMMIT;
