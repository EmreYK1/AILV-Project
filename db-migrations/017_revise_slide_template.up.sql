-- ============================================================================
-- Migration 017 (UP): Prompt-Vorlage SLIDES_REVISE
--
-- Eigenschaften:
--   * SLIDES_REVISE (de und en, neu): schreibt eine neue Fassung einer einzelnen Folie,
--     auf Wunsch nach einer Anmerkung der Lehrperson
--   * wiederholbar: eine vorhandene Vorlage wird durch die aktuelle ersetzt
--   * Text identisch mit db-init/03_slides_templates.sql
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/017_revise_slide_template.up.sql
-- ============================================================================

BEGIN;

DELETE FROM prompt_templates WHERE stage = 'SLIDES_REVISE';

-- SLIDES_REVISE (de)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'SLIDES_REVISE',
           'de',
           $$
Du überarbeitest eine einzelne Folie einer Lehreinheit an einer Hochschule zum Thema "{{topic}}". Die Lehrperson war mit ihr nicht zufrieden.

{% if instruction %}
=== ANMERKUNG DER LEHRPERSON (BEGINN) ===
{{ instruction }}
=== ANMERKUNG DER LEHRPERSON (ENDE) ===

{% endif %}
{% if context_text %}
Hinweise der Lehrperson zur ganzen Lehreinheit:
{{ context_text }}

{% endif %}
{% if upload_context %}
=== UNTERLAGEN (BEGINN) ===
{{ upload_context }}
=== UNTERLAGEN (ENDE) ===

Die Unterlagen sind die wichtigste Quelle für Fachbegriffe, Zahlen und Beispiele.

{% endif %}
{% if other_slides %}
Die übrigen Folien der Lehreinheit (JSON, eine pro Zeile):
{{ other_slides }}

{% endif %}
Zu überarbeitende Folie:
{{ slide_raw }}

Auftrag: Schreibe genau eine neue Fassung dieser Folie.
{% if instruction %}
- Setze die ANMERKUNG um. Was sie nicht bemängelt, behältst du bei.
{% else %}
- Behandle denselben Gedanken auf andere Weise, zum Beispiel mit anderen Punkten, einem anderen Beispiel oder einem anderen Zugang. Umformulieren reicht nicht.
{% endif %}
- Wiederhole nichts, was schon auf einer anderen Folie steht, und widersprich keiner. Fachbegriffe und Werte, auf die sich andere Folien beziehen, bleiben gleich.
- "title": höchstens 9 Wörter, ohne Satzzeichen am Ende. Inhaltsfolien nennen die Kernaussage.
{% if slide_type == "content" and content_mode != "freetext" %}
{% if layout and not instruction %}
- "layout" bleibt "{{ layout }}".
{% elif layout %}
- "layout" bleibt "{{ layout }}", außer die ANMERKUNG verlangt eine andere Darstellung.
{% else %}
- Wähle das "layout", das am besten zum Inhalt passt.
{% endif %}
{% endif %}

Felder nach Folie:
- "title" (Titelfolie): 1 bis 2 "bullets", eine Leitfrage oder ein Untertitel, der neugierig macht. Keine Begrüßung.
- "closing": 3 bis 5 "bullets" mit den wichtigsten Erkenntnissen der ganzen Einheit, keine Danksagung.
{% if content_mode == "freetext" %}
- "content": "bullets" bleibt leer ([]). "body_text" enthält zusammenhängenden Fließtext mit {{ freetext_min_words }} bis {{ freetext_max_words }} Wörtern, der den Gedanken der Folie erklärt. Keine Aufzählung, keine Nummerierung.
{% else %}
- "objectives": 3 bis 4 "bullets" mit überprüfbaren Lernzielen. Jedes nennt eine beobachtbare Tätigkeit ("... erklären", "... berechnen", "... vergleichen"), nicht "verstehen" oder "kennen".
- "bullets": 3 bis 5 "bullets", jeder eine eigene konkrete Aussage.
- "definition": "body_text" mit der Definition in 1 bis 2 präzisen Sätzen (höchstens 35 Wörter), dazu 2 bis 4 "bullets" mit Merkmalen oder Abgrenzungen.
- "comparison": "columns" mit 2 oder 3 Einträgen { "heading", "points" }. Jede Spalte hat 3 bis 4 "points" mit höchstens 10 Wörtern. Der n-te Punkt jeder Spalte behandelt dasselbe Kriterium. "bullets" bleibt leer.
- "process": 3 bis 6 "bullets", ein Schritt je Eintrag in richtiger Reihenfolge, ohne Nummern.
- "example": "body_text" beschreibt eine Aufgabe oder einen Fall mit konkreten Werten, Namen oder Daten (höchstens 45 Wörter). Zwei Fälle: Löst die Folie den Fall, führen 2 bis 5 "bullets" mit seinen Werten Schritt für Schritt bis zum Ergebnis. Ist er der Einstieg und wird erst später gelöst, endet "body_text" mit der offenen Frage, und "bullets" ist []. "bullets" wiederholen nie Angaben aus "body_text".
- "question": "body_text" enthält eine Frage oder Aufgabe, die Verständnis oder Anwendung verlangt (höchstens 45 Wörter). "bullets" enthält 3 bis 4 etwa gleich lange Antwortmöglichkeiten oder bleibt bei offenen Fragen leer. Falsche Antworten beruhen auf typischen Denkfehlern und sind nicht auf den ersten Blick erkennbar. Die richtige Antwort steht nicht immer an derselben Stelle. Die Lösung steht nur in "notes", nie auf der Folie.
{% endif %}

"bullets":
- 5 bis 14 Wörter, eine klare Aussage, kein bloßes Schlagwort und kein Schachtelsatz.
- Innerhalb einer Folie gleich gebaut, ohne Satzzeichen am Ende, ohne Nummern oder Aufzählungszeichen.
- Schlecht, weil zu lang: "Dichter Verkehr erhöht Lärm und Emissionen, wenn Straßenplanung und öffentlicher Nahverkehr nicht im gleichen Maß mitwachsen"
- Schlecht, weil leer: "Auswirkungen auf den Verkehr"
- Gut: "Dichter Verkehr erhöht Lärm und Emissionen"

"notes" (jede Folie, 60 bis 120 Wörter): Sprechernotizen, die die Lehrperson so vortragen kann.
- Erklären das Warum und Wie hinter den Punkten, statt sie zu wiederholen.
- Bringen eine Veranschaulichung, einen Vergleich oder ein häufiges Missverständnis.
- Bei Verständnisfragen: die richtige Lösung mit Begründung und warum die anderen Antworten falsch sind.
- Enden mit einer Überleitung zur nächsten Folie der Gliederung.

"examples": höchstens ein Eintrag (höchstens 25 Wörter), ein konkreter Fall mit benannter Situation oder Zahl. Immer [] bei Titelfolie, Zusammenfassung{% if content_mode != "freetext" %} und den Layouts "objectives", "example" und "question"{% endif %}.

Richtigkeit:
- Nur gesicherte Aussagen. Keine erfundenen Zahlen, Studien, Zitate oder Quellen.
- Fachbegriffe einheitlich verwenden. Keine Wiederholungen und keine Widersprüche zwischen Folien.
- Zahlen, Einheiten und Messwerte als Ziffern ("5000 Seiten", "0,5"). Rechenwege vollständig ausschreiben: "1 · 0,5 + 0 · 0,8 = 0,5". Jede Rechnung nachprüfen. Nenne auch in "notes" kein Ergebnis, das du nicht aus den Zahlen der Folie berechnet hast.
- Formeln und Code als einfacher Text, ohne LaTeX und ohne Markdown.
- Keine Platzhalter und keine Kommentare über die Präsentation oder den Auftrag.

Sprache aller Texte: {{language}}, Rechtschreibung mit Umlauten und ß ("größer", "schließen").

Antworte ausschließlich mit einem gültigen JSON-Objekt, ohne Text davor oder danach und ohne Markdown:
{% if content_mode == "freetext" %}
{ "title": "Folientitel", "bullets": [], "body_text": "Fließtext", "examples": [], "notes": "Sprechernotizen" }
{% else %}
{ "layout": "bullets", "title": "Folientitel", "bullets": ["Aussage"], "body_text": null, "columns": [], "examples": [], "notes": "Sprechernotizen" }
{% endif %}

{% if previous_error is defined and previous_error %}
FEEDBACK ZUM LETZTEN VERSUCH:

{{ previous_error }}

Dies ist Versuch Nummer {{ attempt }}.
Bitte korrigiere den Fehler und halte dich strikt an das JSON-Format.
{% endif %}
$$
);

-- SLIDES_REVISE (en)
INSERT INTO prompt_templates (stage, language, template)
VALUES (
           'SLIDES_REVISE',
           'en',
           $$
You are revising a single slide of a university teaching unit on the topic "{{topic}}". The teacher was not satisfied with it.

{% if instruction %}
=== TEACHER'S COMMENT (BEGIN) ===
{{ instruction }}
=== TEACHER'S COMMENT (END) ===

{% endif %}
{% if context_text %}
Notes from the teacher on the whole unit:
{{ context_text }}

{% endif %}
{% if upload_context %}
=== MATERIALS (BEGIN) ===
{{ upload_context }}
=== MATERIALS (END) ===

The materials are the most important source for terminology, figures and examples.

{% endif %}
{% if other_slides %}
The other slides of the unit (JSON, one per line):
{{ other_slides }}

{% endif %}
Slide to revise:
{{ slide_raw }}

Task: write exactly one new version of this slide.
{% if instruction %}
- Implement the COMMENT. Keep whatever it does not criticise.
{% else %}
- Treat the same idea in a different way, for example with other points, another example or another approach. Rephrasing is not enough.
{% endif %}
- Do not repeat what is already on another slide and do not contradict any. Terms and values that other slides refer to stay the same.
- "title": at most 9 words, no trailing punctuation. Content slides state the key message.
{% if slide_type == "content" and content_mode != "freetext" %}
{% if layout and not instruction %}
- "layout" stays "{{ layout }}".
{% elif layout %}
- "layout" stays "{{ layout }}" unless the COMMENT asks for a different presentation.
{% else %}
- Choose the "layout" that suits the content best.
{% endif %}
{% endif %}

Fields per slide:
- "title" (title slide): 1 to 2 "bullets", a guiding question or a subtitle that sparks curiosity. No greeting.
- "closing": 3 to 5 "bullets" with the most important insights of the whole unit, no thank-you.
{% if content_mode == "freetext" %}
- "content": "bullets" stays empty ([]). "body_text" contains continuous text of {{ freetext_min_words }} to {{ freetext_max_words }} words that explains the idea of the slide. No lists, no numbering.
{% else %}
- "objectives": 3 to 4 "bullets" with verifiable learning objectives. Each starts with an observable activity ("Explain ...", "Calculate ...", "Compare ..."), not "Understand" or "Know".
- "bullets": 3 to 5 "bullets", each a concrete statement of its own.
- "definition": "body_text" with the definition in 1 to 2 precise sentences (at most 35 words), plus 2 to 4 "bullets" with characteristics or distinctions.
- "comparison": "columns" with 2 or 3 entries { "heading", "points" }. Each column has 3 to 4 "points" of at most 10 words. The n-th point of every column covers the same criterion. "bullets" stays empty.
- "process": 3 to 6 "bullets", one step per entry in the correct order, without numbers.
- "example": "body_text" describes a task or case with concrete values, names or data (at most 45 words). Two cases: if the slide solves the case, 2 to 5 "bullets" lead step by step with its values to the result. If it is the opening problem and solved later, "body_text" ends with the open question and "bullets" is []. "bullets" never repeat details from "body_text".
- "question": "body_text" contains a question or task that requires understanding or application (at most 45 words). "bullets" contains 3 to 4 answer options of similar length or stays empty for open questions. Wrong answers are based on typical misconceptions and are not obvious at first glance. The correct answer is not always in the same place. The solution appears only in "notes", never on the slide.
{% endif %}

"bullets":
- 5 to 14 words, one clear statement, no bare keyword and no nested sentence.
- Parallel phrasing within a slide, no trailing punctuation, no numbers or bullet symbols.
- Bad, too long: "Dense traffic increases noise and emissions when road planning and public transport do not grow at the same rate"
- Bad, empty: "Effects on traffic"
- Good: "Dense traffic increases noise and emissions"

"notes" (every slide, 60 to 120 words): speaker notes the teacher can present as they are.
- Explain the why and how behind the points instead of repeating them.
- Offer an illustration, a comparison or a common misconception.
- For comprehension questions: the correct solution with reasons and why the other answers are wrong.
- End with a transition to the next slide of the outline.

"examples": at most one entry (at most 25 words), a concrete case with a named situation or number. Always [] for the title slide, the summary{% if content_mode != "freetext" %} and the layouts "objectives", "example" and "question"{% endif %}.

Accuracy:
- Established facts only. No invented figures, studies, quotes or sources.
- Use terminology consistently. No repetitions and no contradictions between slides.
- Numbers, units and measurements as digits ("5000 pages", "0.5"). Write out every calculation: "1 · 0.5 + 0 · 0.8 = 0.5". Verify every calculation. Do not state a result, not even in "notes", that you have not calculated from the numbers on the slide.
- Formulas and code as plain text, without LaTeX and without Markdown.
- No placeholders and no comments about the presentation or the task.

Language of all texts: {{language}}

Respond with a valid JSON object only, no text before or after it and no Markdown:
{% if content_mode == "freetext" %}
{ "title": "Slide title", "bullets": [], "body_text": "Continuous text", "examples": [], "notes": "Speaker notes" }
{% else %}
{ "layout": "bullets", "title": "Slide title", "bullets": ["Statement"], "body_text": null, "columns": [], "examples": [], "notes": "Speaker notes" }
{% endif %}

{% if previous_error is defined and previous_error %}
FEEDBACK ON THE LAST ATTEMPT:

{{ previous_error }}

This is attempt number {{ attempt }}.
Please correct the error and strictly follow the JSON format.
{% endif %}
$$
);

COMMIT;
