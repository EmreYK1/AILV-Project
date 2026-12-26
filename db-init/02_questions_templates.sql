-- SKELETON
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

-- CONTENT
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'CONTENT',
           'de',
           $$
               Du erhältst das folgende Rohgerüst für Prüfungsfragen:
{{skeleton_data}}

Erzeuge daraus vollständige Prüfungsfragen zum Thema "{{topic}}".

{% if context_text %}
Zusätzlicher Kontext vom Nutzer:
{{ context_text }}

{% endif %}
{% if upload_context %}
Inhalt aus hochgeladenem Dokument:
{{ upload_context }}

{% endif %}

Regeln:
- rationale und choices nennen den Inhalt einer Antwortoption, nie ihre Nummer oder ihren Buchstaben. Die Reihenfolge der Optionen wird später gemischt.
- Schreibe jede Frage in der Sprache: {{language}}
- type bestimmt das Format:
  - SCQ (Single Choice Question): 1 Frage + 4-5 Antwortoptionen, GENAU 1 richtig.
    Verwende "correct_index" (Integer) für den Index der einzig richtigen Antwort.
    Die rationale enthält eine Begründung, warum die richtige Antwort korrekt ist.
  - MCQ (Multiple Choice Question / Multiple Response): 1 Frage + 4-6 Antwortoptionen, MEHRERE richtig (mindestens 2).
    Verwende "correct_indices" (Array von Integers) für alle korrekten Antworten.
    Die rationale erklärt, welche Antworten korrekt sind und warum.
  - SHORT_ANSWER (Kurzantwort): 1 Frage + 1 kurze, korrekte Antwort.
    Die korrekte Antwort wird im Feld "answer" gespeichert.
  - TRUE_FALSE: 1 Frage + 2 Antwortoptionen (TRUE und FALSE), genau 1 richtig.
    Verwende "correct_index" (Integer) für die richtige Antwort.
    Die rationale enthält eine Begründung.
- difficulty beachten (Komplexität & Umfang)

Antwortformat: JSON-Array mit Objekten:
- SCQ:         { "stem": "Fragetext...", "type": "SCQ", "choices": ["A","B","C","D"], "correct_index": 2, "rationale": "Begründung...", "difficulty": "..."}
- MCQ:         { "stem": "Fragetext...", "type": "MCQ", "choices": ["A","B","C","D","E"], "correct_indices": [0, 2], "rationale": "Beide Aussagen sind korrekt, weil...", "difficulty": "..."}
- SHORT_ANSWER: { "stem": "Fragetext...", "type": "SHORT_ANSWER", "answer": "Korrekte Antwort hier", "difficulty": "..."}
- TRUE_FALSE:  { "stem": "Fragetext...", "type": "TRUE_FALSE", "choices": ["TRUE","FALSE"], "correct_index": 0, "rationale": "Begründung...", "difficulty": "..."}

{% if previous_error is defined and previous_error %}
FEEDBACK ZUM LETZTEN VERSUCH:

{{ previous_error }}

Dies ist Versuch Nummer {{ attempt }}.
Bitte korrigiere den Fehler und halte dich strikt an das JSON-Format.
{% endif %}
$$
);

-- IMPROVE
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'IMPROVE',
           'de',
           $$
               Verbessere die folgenden Prüfungsfragen sprachlich und didaktisch, ohne deren Kern zu verändern:

{{questions_raw}}

Optimierungsregeln:
- klare, eindeutige Formulierungen
- Fachterminologie korrekt und konsistent
- SCQ/MCQ-Optionen plausibel und unterscheidbar
- Rationale präzisieren, kurz und evidenzbasiert
- Bei MCQ-Fragen: correct_indices als Array beibehalten, nie auf correct_index wechseln
- Bei SCQ-Fragen: correct_index als Integer beibehalten, nie auf correct_indices wechseln
- Keine Hinweise auf internen Bewertungsprozess

Antwortformat: gleiche Struktur wie Eingabe (JSON-Array).

{% if previous_error is defined and previous_error %}
FEEDBACK ZUM LETZTEN VERSUCH:

{{ previous_error }}

Dies ist Versuch Nummer {{ attempt }}.
Bitte korrigiere den Fehler und halte dich strikt an das JSON-Format.
{% endif %}
$$
);

-- ENGLISH TEMPLATES ----------------------------------------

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

-- CONTENT (en)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'CONTENT',
           'en',
           $$
               You receive the following raw skeleton for exam questions:
{{skeleton_data}}

Generate complete exam questions from it on the topic "{{topic}}".

{% if context_text %}
Additional context from user:
{{ context_text }}

{% endif %}
{% if upload_context %}
Input from uploaded document:
{{ upload_context }}

{% endif %}

Rules:
- rationale and choices name the content of an answer option, never its number or letter. The order of the options is shuffled later.
- Write each question in the language: {{language}}
- type determines the format:
  - SCQ (Single Choice Question): 1 question + 4-5 answer options, EXACTLY 1 correct.
    Use "correct_index" (integer) for the index of the single correct answer.
    The rationale explains why the correct answer is right.
  - MCQ (Multiple Choice Question / Multiple Response): 1 question + 4-6 options, MULTIPLE correct (at least 2).
    Use "correct_indices" (array of integers) for all correct answers.
    The rationale explains which answers are correct and why.
  - SHORT_ANSWER: 1 question + 1 short, correct answer stored in the "answer" field.
  - TRUE_FALSE: 1 question + 2 options (TRUE and FALSE), exactly 1 correct.
    Use "correct_index" (integer) for the correct answer.
- Consider difficulty (complexity & scope)

Response format: JSON array with objects:
- SCQ:          { "stem": "Question text...", "type": "SCQ", "choices": ["A","B","C","D"], "correct_index": 2, "rationale": "Explanation...", "difficulty": "..."}
- MCQ:          { "stem": "Question text...", "type": "MCQ", "choices": ["A","B","C","D","E"], "correct_indices": [0, 2], "rationale": "Both statements are correct because...", "difficulty": "..."}
- Short answer: { "stem": "Question text...", "type": "SHORT_ANSWER", "answer": "Correct answer here", "difficulty": "..."}
- TRUE_FALSE:   { "stem": "Question text...", "type": "TRUE_FALSE", "choices": ["TRUE","FALSE"], "correct_index": 0, "rationale": "Explanation...", "difficulty": "..."}

{% if previous_error is defined and previous_error %}
FEEDBACK:
{{ previous_error }}

Attempt {{ attempt }} – please fix the issue.
{% endif %}
$$
);

-- IMPROVE (en)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'IMPROVE',
           'en',
           $$
               Improve the following exam questions linguistically and didactically without changing their core:

{{questions_raw}}

Optimization rules:
- clear, unambiguous formulations
- correct and consistent terminology
- plausible and distinguishable SCQ/MCQ options
- refine rationale, brief and evidence-based
- For MCQ questions: keep correct_indices as an array, never switch to correct_index
- For SCQ questions: keep correct_index as an integer, never switch to correct_indices
- No hints about internal evaluation process

               Response format: same structure as input (JSON array).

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

-- FACT_CHECK (de)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'FACT_CHECK',
           'de',
           $$
Du prüfst Prüfungsfragen gegen Unterlagen. Für jede Frage entscheidest du, ob die richtige Antwort in den Unterlagen steht, und belegst das mit einem wörtlichen Zitat.

Fragen (JSON):
{{questions_raw}}

=== UNTERLAGEN (BEGINN) ===
{% if context_text %}
{{ context_text }}

{% endif %}
{% if upload_context %}
{{ upload_context }}
{% endif %}
=== UNTERLAGEN (ENDE) ===

Vorgehen für jede Frage:
1. Bestimme die richtige Antwort der Frage (bei SCQ/TRUE_FALSE "choices[correct_index]", bei MCQ alle "choices[correct_indices]", bei SHORT_ANSWER "answer").
2. Suche zwischen "UNTERLAGEN (BEGINN)" und "UNTERLAGEN (ENDE)" den Satz, in dem diese Antwort steht.
3. Kopiere diesen ganzen Satz Zeichen für Zeichen, vom Satzanfang bis zum Satzende, in "evidence".
4. Wähle den Status:
   - "supported": Die Unterlagen belegen die richtige Antwort vollständig.
   - "partially_supported": Die Unterlagen belegen nur einen Teil der Antwort. In "note" steht, was fehlt.
   - "not_supported": Kein Satz der UNTERLAGEN enthält die Antwort. Dann ist "evidence" eine leere Liste [].

Regeln für Zitate (sehr wichtig, sonst wird die Antwort abgelehnt):
- Ein Zitat ist ein Satz oder Satzteil, der GENAU SO in den UNTERLAGEN steht. Kein Wort ändern, kein Wort ergänzen, nichts kürzen in der Mitte.
- Niemals zwei Sätze zu einem Zitat zusammenfügen. Für mehrere Belege mehrere Einträge in "evidence" verwenden.
- Niemals eigene Sätze oder Zusammenfassungen als Zitat schreiben.
- Niemals aus den Fragen zitieren ("stem", "choices", "answer", "rationale"). Zitate kommen nur aus den UNTERLAGEN.
- Einen Satz nicht vorzeitig mit einem Punkt beenden: Geht der Satz in den UNTERLAGEN weiter, kopiere ihn bis zu seinem Ende.
- Sätze wie "Der Text erwähnt nicht ..." sind KEIN Zitat. Sie gehören in "note", und der Status ist dann "not_supported".
- Verwende nur die UNTERLAGEN, kein eigenes Wissen.

Beispiel: Steht in den Unterlagen "Ein Index beschleunigt den Zugriff auf bestimmte Spalten einer Tabelle.", dann ist
  richtig: "Ein Index beschleunigt den Zugriff auf bestimmte Spalten einer Tabelle."
  falsch:  "Ein Index macht den Zugriff auf Spalten schneller."

Weitere Regeln:
- Für jede Frage genau ein Ergebnis mit derselben "id" wie in den Fragen.
- Die Fragen selbst nicht verändern.

Antworte NUR mit einer JSON-Liste, ohne zusätzlichen Text:
[{"id": <id der Frage>, "status": "supported|partially_supported|not_supported", "evidence": ["wörtliches Zitat"], "note": "kurze Begründung in einem Satz"}]
{% if previous_error is defined and previous_error %}

FEEDBACK ZUM LETZTEN VERSUCH:
{{ previous_error }}

Dies ist Versuch Nummer {{ attempt }}. Korrigiere genau diesen Fehler. Ist ein ähnlichster Satz genannt und belegt er die Antwort, kopiere ihn genau so. Sonst setze den Status auf "not_supported" mit leerer "evidence".
{% endif %}
$$
);

-- FACT_CHECK (en)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'FACT_CHECK',
           'en',
           $$
You check exam questions against reference materials. For each question, decide whether the correct answer appears in the materials and support it with a verbatim quote.

Questions (JSON):
{{questions_raw}}

=== MATERIALS (BEGIN) ===
{% if context_text %}
{{ context_text }}

{% endif %}
{% if upload_context %}
{{ upload_context }}
{% endif %}
=== MATERIALS (END) ===

Procedure for each question:
1. Determine the correct answer of the question (SCQ/TRUE_FALSE: "choices[correct_index]", MCQ: all "choices[correct_indices]", SHORT_ANSWER: "answer").
2. Between "MATERIALS (BEGIN)" and "MATERIALS (END)", find the sentence that contains this answer.
3. Copy this whole sentence character by character, from its start to its end, into "evidence".
4. Choose the status:
   - "supported": The materials fully support the correct answer.
   - "partially_supported": The materials support only part of the answer. "note" says what is missing.
   - "not_supported": No sentence in the MATERIALS contains the answer. Then "evidence" is an empty list [].

Rules for quotes (very important, otherwise the answer is rejected):
- A quote is a sentence or part of a sentence that appears EXACTLY like this in the MATERIALS. Do not change, add or remove any word in the middle.
- Never join two sentences into one quote. Use several entries in "evidence" for several pieces of evidence.
- Never write your own sentences or summaries as a quote.
- Never quote from the questions ("stem", "choices", "answer", "rationale"). Quotes come only from the MATERIALS.
- Do not end a sentence early with a period: if the sentence continues in the MATERIALS, copy it to its end.
- Sentences like "The text does not mention ..." are NOT quotes. They belong in "note", and the status is then "not_supported".
- Use only the MATERIALS, not your own knowledge.

Example: If the materials say "An index speeds up access to specific columns of a table.", then
  correct: "An index speeds up access to specific columns of a table."
  wrong:   "An index makes column access faster."

Further rules:
- Exactly one result per question, with the same "id" as in the questions.
- Do not modify the questions themselves.

Respond ONLY with a JSON list, no additional text:
[{"id": <id of the question>, "status": "supported|partially_supported|not_supported", "evidence": ["verbatim quote"], "note": "short reason in one sentence"}]
{% if previous_error is defined and previous_error %}

FEEDBACK ON THE LAST ATTEMPT:
{{ previous_error }}

This is attempt number {{ attempt }}. Fix exactly this error. If a most similar sentence is given and it supports the answer, copy it exactly. Otherwise set the status to "not_supported" with empty "evidence".
{% endif %}
$$
);

-- EVALUIERUNG (SCRUM-73): Antwort des Modells auf eine Testfrage --------------

-- EVAL_ANSWER (de)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'EVAL_ANSWER',
           'de',
           $$
Beantworte die folgende Frage kurz und sachlich in einem bis drei Sätzen auf Deutsch.
{% if context %}
Verwende nur den folgenden Kontext. Steht die Antwort nicht im Kontext, schreibe genau: "Die Antwort steht nicht im Kontext."

=== KONTEXT (BEGINN) ===
{{ context }}
=== KONTEXT (ENDE) ===
{% endif %}

Frage: {{ question }}

Gib nur die Antwort als Fließtext zurück, ohne Überschrift, ohne Aufzählung, ohne JSON und ohne Wiederholung der Frage.
$$
);

-- EVAL_ANSWER (en)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'EVAL_ANSWER',
           'en',
           $$
Answer the following question briefly and factually in one to three sentences in English.
{% if context %}
Use only the following context. If the answer is not in the context, write exactly: "The answer is not in the context."

=== CONTEXT (BEGIN) ===
{{ context }}
=== CONTEXT (END) ===
{% endif %}

Question: {{ question }}

Return only the answer as plain text, without a heading, without a list, without JSON and without repeating the question.
$$
);
