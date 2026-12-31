# Testunterlagen für das Fact-Checking

Unterlagen, Fragen und das Ergebnis, das die Prüfung dafür liefern soll. Damit lässt sich beurteilen, wie gut ein Modell oder eine geänderte Vorlage prüft. Die Regeln beschreibt [Fact-Checking](../../../../docs/features/fact-checking.md).

| `<name>` | Fragen | `supported` | `partially_supported` | `not_supported` |
|---|---:|---:|---:|---:|
| `datenbanken_de` | 6 | 4 | 1 | 1 |
| `netzwerke_de` | 6 | 4 | 1 | 1 |
| `operating_systems_en` | 6 | 3 | 2 | 1 |

Alle Fragetypen kommen vor. Die Texte sind selbst geschrieben und enthalten keine personenbezogenen Daten.

## Dateien

| Datei | Inhalt |
|---|---|
| `doc_<name>.txt` | Text der Unterlage |
| `doc_<name>.pdf` | Derselbe Text als PDF für den Upload |
| `questions_<name>.json` | Fragen im Format nach der Stufe `IMPROVE` |
| `expected_<name>.json` | Erwartetes Ergebnis je Frage |

## Ein Modell prüfen

In die Vorlage `FACT_CHECK` die Fragen als `questions_raw` und den Text der Unterlage als `upload_context` einsetzen, an das Modell schicken und die Antwort mit `expected_<name>.json` vergleichen.

Beim Generieren über die Website entstehen eigene Fragen, die erwarteten Ergebnisse passen dann nur sinngemäß.

## Ändern oder erweitern

- Für eine neue Unterlage alle vier Dateien anlegen und die Tabelle ergänzen.
- Nach einer Textänderung auch das PDF neu erzeugen.
- Zitate müssen wörtlich in der `.txt` und im ausgelesenen Text der `.pdf` stehen.
- `tests/unit/validators/test_fact_check_fixtures.py` prüft die Dateien.
