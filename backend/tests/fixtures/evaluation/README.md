# Test-Sets für die Evaluierung

Fertige Test-Sets mit kurzen Referenzantworten. Wozu sie dienen, beschreibt [Evaluierung](../../../../docs/features/evaluation.md).

| Datei | Sprache | Fragen | Themen |
|---|---|---:|---|
| `testset_grundlagen.json` | de | 16 | Relationale Datenbanken, Computernetzwerke |
| `testset_grundlagen_en.json` | en | 8 | Betriebssysteme |

Es sind zwei Dateien, weil ein Test-Set genau eine Sprache hat und das Modell in dieser Sprache antwortet.

## Fragen

Die Nummer ist die Position im Test-Set:

| Art | Deutsch | Englisch |
|---|---|---|
| Wissensfrage, auch ohne Kontext beantwortbar | 1–4, 9–12 | 1–4 |
| Nur mit dem Kontext beantwortbar | 5, 6, 13, 14 | 5, 6 |
| Schwieriger: Begründung oder mehrere Teile | 7, 8, 15, 16 | 7, 8 |

`context` ist der vollständige Text der passenden [Unterlage](../fact_check/README.md). Alle Texte sind selbst geschrieben und enthalten keine personenbezogenen Daten.

## Verwenden

Auf der Seite „Evaluierung“ importieren oder an `POST /api/evaluation/test-sets/import` senden.

`tests/integration/test_evaluation_fixtures.py` prüft beide Dateien auf Format, Grenzwerte und doppelte Fragen und vergleicht den Kontext mit der Unterlage.
