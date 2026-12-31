# Fact-Checking

Wer Fragen aus eigenen Unterlagen generiert, sieht zu jeder Frage, ob und wo die Antwort in der Unterlage steht. Die Prüfung läuft als letzte Stufe `FACT_CHECK` und ändert die Fragen nicht.

## Grundregeln

- Geprüft wird nur mit Unterlagen, also mit `context_text` oder `upload_context`. Ohne sie bleibt `fact_check` leer.
- Maßgeblich ist allein die Unterlage, nicht das Wissen des Modells.
- Jedes Zitat muss wörtlich in der Unterlage stehen. Das prüft das Backend, nicht die KI.
- Scheitert die Prüfung, werden die Fragen trotzdem ausgeliefert.

Geprüft werden Frage, richtige Antworten und Begründung. Falsche Antwortmöglichkeiten müssen nicht in der Unterlage vorkommen.

## Ergebnis

```json
{
  "status": "supported",
  "evidence": ["Die erste Normalform verlangt, dass alle Attributwerte atomar sind."],
  "note": "Die Anforderung wird in der Unterlage wörtlich genannt."
}
```

| `status` | Bedeutung | `evidence` |
|---|---|---|
| `supported` | Frage und Antwort sind belegt | mindestens ein Zitat |
| `partially_supported` | Nur ein Teil ist belegt | mindestens ein Zitat |
| `not_supported` | Die Unterlage sagt dazu nichts | leer |
| `not_checked` | Prüfung nicht möglich oder Frage danach geändert. Setzt nur das Backend. | leer |

Das Ergebnis wird mit der Frage gespeichert. Ändert jemand Fragetext, Antworten oder Begründung, wird es zu `not_checked`. Eine Änderung der Schwierigkeit lässt es unverändert.

## Ablauf

```mermaid
flowchart TD
    A[Fertige Fragen eines Batches] --> B{Unterlagen vorhanden?}
    B -- nein --> C[fact_check bleibt leer]
    B -- ja --> D[KI sucht Belege]
    D --> E{Alle Ergebnisse gültig?}
    E -- ja --> F[Ergebnisse übernehmen]
    E -- nein, noch Versuche --> D
    E -- nein, 3 Versuche --> G[Gültige behalten,<br>übrige: not_checked]
    D -- KI nicht erreichbar --> H[Alle: not_checked]
```

Ungültig ist eine Antwort, wenn das JSON fehlerhaft ist, ein Ergebnis fehlt oder doppelt vorkommt, Status und Zitate nicht zusammenpassen oder ein Zitat nicht wörtlich vorkommt. Der nächste Versuch bekommt alle falschen Zitate genannt, dazu den ähnlichsten Satz aus der Unterlage.

**Warum einzelne Ergebnisse behalten werden:** Sonst würde ein falsches Zitat die Belege aller Fragen des Batches zunichtemachen.

**Warum `not_checked` und nicht `not_supported`:** Ein falsches Zitat heißt nur, dass der Beleg nicht bestätigt ist. Oft steht die Antwort in der Unterlage, und das Modell hat den Satz umformuliert.

### Vergleich der Zitate

- Leerraum, Groß- und Kleinschreibung sowie verschiedene Anführungszeichen und Striche zählen nicht.
- Ein Satzzeichen am Ende zählt nicht.
- Ein Zitat braucht mindestens 15 Zeichen.

## Code

| Datei | Aufgabe |
|---|---|
| `services/generation/fact_check_service.py` | Stufe ausführen, Ergebnisse an die Fragen hängen |
| `services/validators/fact_check_validator.py` | Antwort und Zitate prüfen |
| `db-init/02_questions_templates.sql` | Vorlage `FACT_CHECK` |

Im Prompt-Editor der App lässt sich diese Vorlage nicht bearbeiten.

## Grenzen

- Die Prüfung zeigt, dass ein Zitat in der Unterlage steht. Ob es die Antwort wirklich belegt, beurteilt die KI.
- Kleine lokale Modelle erkennen `partially_supported` kaum. Mit `qwen3:8b` stimmten bei 14 von 18 Testfragen Ergebnis und Erwartung überein, alle Abweichungen betrafen diesen Status.
- Bei PDFs steht manchmal eine Überschrift am Anfang des Zitats, weil im ausgelesenen Text kein Satzzeichen dazwischen steht.

Zum Ausprobieren gibt es [Unterlagen, Fragen und erwartete Ergebnisse](../../backend/tests/fixtures/fact_check/README.md).
