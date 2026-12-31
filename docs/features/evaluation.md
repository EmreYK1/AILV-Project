# Evaluierung

Die Evaluierung zeigt, wie gut ein KI-Modell Fachfragen beantwortet. Damit lassen sich Modelle vergleichen, zum Beispiel ein lokales mit GPT-4o.

Ein **Test-Set** enthält Fragen mit erwarteter Antwort. In einem **Testlauf** beantwortet ein Modell alle Fragen, und jede Antwort wird mit der erwarteten verglichen. Mit den Fragen im Archiv hat das nichts zu tun.

> Der Score misst, wie ähnlich zwei Antworten klingen, nicht ob die Antwort stimmt. Siehe [Grenzen](#grenzen).

## Einrichten

Bewertet wird immer mit einem lokalen Modell über [Ollama](ollama.md), auch wenn OpenAI geantwortet hat:

```bash
ollama pull nomic-embed-text
```

Ist es nicht erreichbar, laufen Testläufe trotzdem durch, aber ohne Score.

## Test-Sets

Fragen lassen sich in der App eintragen oder als JSON importieren:

```json
{
  "name": "Netzwerke",
  "language": "de",
  "description": "optional",
  "items": [
    {
      "question": "Wie läuft der Drei-Wege-Handshake von TCP ab?",
      "expected_answer": "Der Client sendet SYN, der Server antwortet mit SYN-ACK, der Client bestätigt mit ACK.",
      "context": "optional: Text, auf den sich die Antwort stützen soll"
    }
  ]
}
```

- Höchstens 100 Fragen pro Test-Set und 5.000 Zeichen Kontext pro Frage. Ist beim Import eine Frage ungültig, wird nichts gespeichert.
- Ein Test-Set hat eine Sprache, `de` oder `en`. In ihr antwortet auch das Modell.
- Erwartete Antworten kurz halten, ein bis zwei Sätze.

Zwei fertige Test-Sets liegen in [`backend/tests/fixtures/evaluation/`](../../backend/tests/fixtures/evaluation/README.md).

## Testlauf

1. Das Backend prüft Modell und Test-Set und startet einen Job vom Typ `evaluation`.
2. Für jede Frage füllt es die Vorlage `EVAL_ANSWER`, holt die Antwort und misst die Dauer.
3. Antwort und erwartete Antwort werden in Vektoren umgewandelt. Der Score ist ihre Kosinus-Ähnlichkeit von 0 bis 1.
4. Ab `EVALUATION_MATCH_THRESHOLD` (Standard `0.80`) gilt die Antwort als übereinstimmend.
5. Jedes Ergebnis wird sofort gespeichert.

Schlägt eine einzelne Frage fehl, geht der Lauf weiter, und der Grund steht beim Ergebnis. Nach einem Abbruch bleiben die bisherigen Ergebnisse. Schwellwert und Bewertungsmodell werden beim Start festgehalten, damit alte Läufe nachvollziehbar bleiben.

## Grenzen

Gemessen mit `nomic-embed-text`:

| Antwort | Score | Gilt als übereinstimmend |
|---|---:|---|
| Richtig, anders formuliert | 0,95 | ja |
| Nur zur Hälfte richtig | 0,94 | **ja** |
| Falsche Zahl, „64 Bit“ statt „32 Bit“ | 0,985 | **ja** |
| Anderes Thema aus demselben Fach | 0,57 bis 0,72 | nein |
| Völlig anderes Thema | 0,51 bis 0,59 | nein |

- **Erkannt** werden verfehlte Themen, verwechselte Konzepte und ausweichende Antworten.
- **Nicht erkannt** werden falsche Zahlen, Verneinungen und fehlende Teile, wenn der Rest passt.
- Ein höherer Schwellwert hilft nicht: Er würde richtige, aber frei formulierte Antworten ablehnen, bevor er falsche Zahlen findet.

Beim Vergleich von Modellen deshalb Trefferquote und durchschnittlichen Score gemeinsam betrachten und die Antworten stichprobenartig lesen.

## Code

| Datei | Aufgabe |
|---|---|
| `services/evaluation/test_set_service.py` | Test-Sets und Import |
| `services/evaluation/run_service.py` | Testläufe |
| `services/evaluation/scoring.py` | Bewertung |
| `db-init/02_questions_templates.sql` | Vorlage `EVAL_ANSWER` |
