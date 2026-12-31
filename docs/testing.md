# Tests

## Alle Prüfungen

```bash
# in backend/, Docker muss laufen
docker compose -f compose.test.yml run --build --rm tests

# in frontend/
npm ci
npx tsc --noEmit
VITE_API_BASE=http://ailv-test.invalid npm test -- --run
VITE_API_BASE=http://ailv-test.invalid npm run build
```

In PowerShell die Variable vorher setzen: `$env:VITE_API_BASE = "http://ailv-test.invalid"`

Die Tests brauchen keine `.env`, keinen API-Key und kein laufendes Backend.

## Backend

| Ordner | Inhalt |
|---|---|
| `tests/unit/` | Regeln und Abläufe ohne Datenbank |
| `tests/integration/` | Endpunkte und Abläufe mit PostgreSQL |
| `tests/fixtures/` | Gemeinsame Testdaten |
| `tests/fakes/` | Ersatz für KI, E-Mail und Fortschritt |

`--build` ist nur beim ersten Mal und nach Änderungen an Abhängigkeiten nötig. Nur ein Teil der Tests:

```bash
docker compose -f compose.test.yml run --rm tests tests/unit -q
docker compose -f compose.test.yml run --rm tests tests/integration/test_courses_api.py -v
docker compose -f compose.test.yml run --rm tests -k "duplicate" -v
```

Mit Testabdeckung, der Bericht liegt danach in `backend/reports/htmlcov/`:

```bash
docker compose -f compose.test.yml run --rm tests --cov=app --cov-report=term --cov-report=html:reports/htmlcov
```

### Testdatenbank

`compose.test.yml` startet eine eigene PostgreSQL-Datenbank, die Entwicklungsdatenbank bleibt unberührt. Jeder Test läuft in einer Transaktion, die am Ende zurückgerollt wird, auch nach `commit()`. Das Netzwerk der Container ist abgeschottet, echte KI- oder Mailaufrufe sind also nicht möglich.

Die Tabellen entstehen aus den SQLAlchemy-Modellen. Regeln und Vorlagen, die nur in `db-init/` stehen, gibt es in den Tests nicht.

Tests lassen sich auch ohne Docker ausführen, die Einstellungen dafür beschreibt `backend/.env.test.example`.

## Frontend

Die Tests liegen in `frontend/src/test/`, geordnet wie der Code. Sie laufen mit Vitest und Testing Library in `jsdom`, API-Aufrufe sind ersetzt.

```bash
VITE_API_BASE=http://ailv-test.invalid npx vitest run src/test/pages/ArchivePage.test.tsx
VITE_API_BASE=http://ailv-test.invalid npm test -- --run --coverage
```

`jsdom` berechnet kein Layout. Änderungen an der Darstellung deshalb zusätzlich im Browser ansehen, auch schmal und im dunklen Design.

## Neue Tests

- Jede Verhaltensänderung bekommt einen Test für Normalfall, Fehlerfall und den Grenzfall aus dem Ticket.
- Bei einem Fehler zuerst den Test schreiben, der ihn zeigt.
- Tests prüfen Verhalten, nicht interne Aufrufe. Ersetzt wird nur, was außerhalb liegt: KI, E-Mail, HTTP.
- Der Name beschreibt das erwartete Verhalten.
- Neue Endpunkte bekommen einen Test, dass fremde Nutzer nicht zugreifen können.
- `monkeypatch.setattr` ersetzt die Funktion dort, wo sie verwendet wird, zum Beispiel `app.services.auth.auth_service.send_reset_email`.
- Dateien nur unter `tmp_path` anlegen.

Fixtures und Fakes beschreibt [`backend/tests/README.md`](../backend/tests/README.md).

## CI

Bei jedem Push laufen auf GitHub Actions zwei Jobs, siehe [`ci.yml`](../.github/workflows/ci.yml):

| Check | Inhalt |
|---|---|
| `Backend Tests` | alle Backend-Tests mit PostgreSQL |
| `Frontend Tests & Build` | Vitest und Produktions-Build |

- Die Typprüfung mit `tsc` läuft in der CI nicht, also vor dem Commit lokal ausführen.
- Geprüft wird der Branch, nicht das Ergebnis des Merges. Vor dem Merge deshalb `main` in den Branch holen.
- Anzahl, Fehler und Testabdeckung stehen im Lauf unter „Summary“, die Berichte unter „Artifacts“.
