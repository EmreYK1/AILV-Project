# Architekturübersicht – AILV Project

## 1. Gesamtüberblick

Das System besteht aus vier Hauptkomponenten:

- **Frontend (React)**: Benutzeroberfläche zur Eingabe von Themen, Anzeige generierter Inhalte und Verwaltung des Archivs
- **Backend (FastAPI)**: Vermittler zwischen Frontend, Datenbank und LLM-API, zuständig für Validierungslogik und Orchestrierung der Generierungsprozesse
- **LLM-API (OpenAI)**: Externe Schnittstelle zur Textgenerierung
- **Datenbank (PostgreSQL)**: Speichert Prompts, generierte Ergebnisse, finalisierte Fragen und Foliensätze, Prompt-Templates sowie Benutzerdaten

## 2. Technologie-Stack

| Schicht | Technologie | Begründung |
|----------|--------------|------------|
| Frontend | React 18 (Vite) mit TypeScript | Moderne, performante UI mit Type-Safety |
| Backend | FastAPI (Python) | Schnell, asynchron, automatische API-Dokumentation |
| DB | PostgreSQL 15 | Zuverlässig, JSONB-Support für flexible Datenstrukturen |
| LLM-API | OpenAI GPT-4o | Abstrakt über REST angebunden, konfigurierbares Modell |
| Auth | JWT + bcrypt | Standardisiert, zustandslos |

## 3. Datenfluss

### Authentifizierung

Bevor ein Nutzer Inhalte generieren oder auf sein Archiv zugreifen kann, muss er sich authentifizieren:

1. **Registrierung:** Der Nutzer sendet Benutzername, E-Mail und Passwort an `POST /api/auth/register`. Das Backend hasht das Passwort mit bcrypt und legt einen neuen Eintrag in der `users`-Tabelle an. Der Benutzername darf kein `@` enthalten, Groß- und Kleinschreibung spielt keine Rolle. Das Frontend meldet den Nutzer danach direkt an. Zusätzlich geht ein Link zur Bestätigung der E-Mail-Adresse hinaus (24 Stunden gültig). Bis dahin zeigt die App einen Hinweis, und die Adresse lässt sich noch korrigieren.
2. **Login:** `POST /api/auth/login` prüft die Credentials gegen den gespeicherten Hash. Bei Erfolg wird ein JWT ausgestellt, der die `user_id` enthält und vom Frontend bei allen weiteren Requests als Bearer-Token mitgesendet wird. Es gilt 8 Stunden. Bei offener App verlängert das Frontend es über `POST /api/auth/refresh`, höchstens bis 7 Tage nach der Anmeldung. Fehlversuche stehen in `rate_limit_attempts` und gelten damit für alle Worker.
3. **Geschützte Endpunkte:** Das Backend extrahiert bei jedem Request die `user_id` aus dem Token und prüft zusätzlich bei Archiv-Operationen, ob der angefragte Datensatz dem eingeloggten User gehört (Owner-Check, 403 bei fremdem Zugriff).
4. **Passwort-Reset:** Der Nutzer fordert über `POST /api/auth/forgot-password` eine Reset-Mail an. Das Backend erzeugt einen Einmal-Token, speichert dessen Hash in `password_reset_tokens` und sendet den Token per SMTP. Über `POST /api/auth/reset-password` kann der Nutzer mit dem Token ein neues Passwort setzen. Der Token wird danach als `used` markiert. Nach einem Passwortwechsel sind alle bisherigen Anmeldungen ungültig.

### PDF-Upload

Vor der Generierung kann der Nutzer optional eine PDF-Datei als Wissensquelle hochladen:

1. Der Nutzer wählt eine PDF-Datei (max. 20 MB) und sendet sie an `POST /api/upload/pdf`.
2. Das Backend prüft Dateigröße und Magic Bytes (`%PDF`). nginx lässt dafür in Produktion bis zu 21 MB durch. Verschlüsselte PDFs werden abgelehnt.
3. PyMuPDF extrahiert den Rohtext seitenweise. Enthält das PDF mehr als 50.000 Zeichen, wird es abgelehnt (`upload_text_too_long`), damit kein Teil der Unterlage unbemerkt fehlt.
4. Das Frontend erhält den extrahierten Text zurück und bindet ihn als `upload_context` in den nachfolgenden Generierungsrequest ein.
5. Das PDF selbst steht in `uploaded_documents` und wird über `upload_document_id` mit dem Auftrag verknüpft. Im Fragen- und Folienarchiv lässt es sich damit wieder herunterladen. PDFs, aus denen nach 7 Tagen keine gespeicherten Fragen oder Folien entstanden sind, löscht der nächste Upload.

### Generierungsjobs

Die Generierung läuft im Hintergrund. `POST /api/generate` und `POST /api/slides/generate` antworten sofort mit einer `job_id`, das Frontend fragt den Stand über `GET /api/jobs/{job_id}` ab (siehe Abschnitt 6). Ergebnis oder Fehlermeldung stehen im Job.

Während ein Job läuft, hält sein Prozess eine Sperre in PostgreSQL (`persistence/job_lock.py`). Beim Start des Backends markiert `services/job_recovery.py` unfertige Jobs ohne Sperre als fehlgeschlagen. Sie werden nicht fortgesetzt, der Nutzer startet sie neu.

### Fragegenerierung

1. Der Nutzer füllt das Formular aus (Thema, Sprache, Anzahl, Fragetypen, Schwierigkeitsverteilung, optional Kontexttext oder hochgeladenes PDF) und sendet `POST /api/generate`.
2. Das Backend validiert die Eingaben über den `GenerateRequestValidator` (z. B. Summe der Schwierigkeitsverteilung = 100 %).
3. Ein neuer `GenerationRequest`-Eintrag wird in der Datenbank angelegt (`request_type = 'questions'`). Ab diesem Punkt ist der Request persistent – auch wenn die Generierung später fehlschlägt.
4. Der Orchestrator startet die **3-Stage-Pipeline** (siehe Abschnitt 4).
5. Nach erfolgreichem Abschluss aller Stages enthält `generated_questions` die fertigen Fragen der letzten Stage (IMPROVE). Das Frontend erhält sie mit dem Jobergebnis.
6. Der Nutzer kann die Fragen im Frontend bearbeiten. Der Export ist gesperrt, bis die Änderungen gespeichert sind.
7. Klickt der Nutzer auf „Speichern", sendet das Frontend `POST /api/finalize`. Das Backend prüft die Ownership, verschiebt die Fragen von `generated_questions` nach `questions` und löscht die temporären Einträge.

### Foliengenerierung

1. Der Nutzer gibt Thema, Sprache, Folienanzahl, Inhaltsmodus (Stichpunkte oder Freitext) und optionalen Kontext an und sendet `POST /api/slides/generate`.
2. Das Backend validiert die Eingaben (`SlidesGenerateRequestValidator`) und legt einen `GenerationRequest`-Eintrag an (`request_type = 'slides'`, `slide_count` gesetzt).
3. Der Slides-Orchestrator startet die **3-Stage-Pipeline** (siehe Abschnitt 4). Alle Zwischenergebnisse werden in `generated_slides` gespeichert.
4. Das Frontend erhält die Folien mit dem Jobergebnis und zeigt eine Vorschau.
5. Der Nutzer kann Folien bearbeiten und dem Deck einen Namen geben. Bis zum Speichern ist der Export bearbeiteter Folien gesperrt.
6. `POST /api/slides/finalize` erhält den Namen, die LV-Auswahl und die bearbeiteten Folien und speichert sie in `slide_decks` und `slides`. Fehlen die Folien in der Anfrage, werden die Entwürfe aus `generated_slides` übernommen. Ein Deck pro Request, eine Zeile in `slides` pro Folie.

### Archiv-Zugriff (Fragen)

1. Das Frontend ruft `GET /api/archive/topics` ab – optional mit einem Suchbegriff (`?q=`).
2. Das Backend aggregiert finalisierte Themen aus `questions` und `generation_requests`, gefiltert nach der `user_id` aus dem JWT.
3. Der Nutzer wählt ein Thema, das Frontend ruft `GET /api/archive/{request_id}/questions` ab.
4. Das Backend prüft die Ownership und liefert alle Fragen zu diesem Request aus der `questions`-Tabelle.
5. Änderungen werden per `PUT /api/archive/{request_id}/questions` gespeichert, Einträge per `DELETE /api/archive/{request_id}` entfernt.

### Archiv-Zugriff (Folien)

1. Das Frontend ruft `GET /api/slides/archive` ab. Das Backend liefert alle `slide_decks`, die dem eingeloggten User gehören.
2. Bei Auswahl eines Decks wird `GET /api/slides/archive/{deck_id}` aufgerufen. Das Backend liefert das Deck mit allen zugehörigen Folien aus der `slides`-Tabelle (sortiert nach `position`).
3. Bearbeitung per `PUT /api/slides/archive/{deck_id}`, Löschen per `DELETE /api/slides/archive/{deck_id}`.

## 4. 3-Stage-Generierungsprozess

Beide Generierungslinien – Fragen und Folien – folgen demselben Pipeline-Prinzip. Jede Stage ruft das LLM mit einem Jinja2-Template auf, das in der `prompt_templates`-Tabelle pro Stage und Sprache hinterlegt ist. Das Ergebnis wird validiert; schlägt die Validierung fehl, wird die Stage bis zu **3-mal** wiederholt. Beim Retry enthält das Template einen `{% if previous_error %}`-Block, der die Fehlermeldung und die Versuchsnummer an das LLM zurückgibt, damit es den Fehler gezielt korrigieren kann.

### Fragen: SKELETON → CONTENT → IMPROVE

1. **SKELETON-Stage:** Erstellt ein strukturelles Gerüst – bestimmt für jede Frage den Typ (`MCQ`, `SHORT_ANSWER`, `TRUE_FALSE`) und den Schwierigkeitsgrad (`easy`, `medium`, `hard`). Das Gerüst wird validiert: Anzahl und Verteilung müssen mit der Anfrage übereinstimmen.

2. **CONTENT-Stage:** Generiert auf Basis des Skeletts vollständige Fragen mit Fragetext, Antwortoptionen (bei MCQ), korrektem Index und einer Begründung (`rationale`). Validiert werden Vollständigkeit und Format jeder Frage.

3. **IMPROVE-Stage:** Optimiert die Fragen aus der CONTENT-Stage sprachlich und didaktisch – verbessert Formulierungen, Präzision und Konsistenz, ohne die Kernstruktur (Typ, Schwierigkeit, korrekte Antwort) zu verändern.

Ein Batch umfasst standardmäßig 30 Fragen (`QUESTION_BATCH_SIZE`). Größere Aufträge laufen in mehreren Batches. Danach sucht die Stage **DEDUPLICATE** in einem Aufruf unter allen Fragen nach inhaltlich doppelten. **REPLACE_DUPLICATES** schreibt den Ersatz in Paketen von der Größe eines Batches.

Fragen im Archiv lassen sich neu generieren. Dafür läuft statt der drei Stages nur **REVISE**: Die KI bekommt die ausgewählten Fragen, die übrigen der Sammlung und auf Wunsch eine Anmerkung, was nicht gepasst hat. Die neuen Fassungen sind Entwürfe, bis sie eine Frage ersetzen oder zusätzlich übernommen werden.

### Folien: SLIDES_OUTLINE → SLIDES_CONTENT → SLIDES_IMPROVE

1. **SLIDES_OUTLINE-Stage:** Erstellt die Gliederung der Präsentation – legt Folientitel, Position und Folientyp (`title`, `content`, `closing`) für jede Folie fest, dazu den Gedanken der Folie (`focus`) und im Stichpunkt-Modus ihre Darstellung (`layout`). Hinweise und Unterlagen fließen schon hier ein. Validiert werden Folienanzahl, Typen und Layouts.

2. **SLIDES_CONTENT-Stage:** Erzeugt auf Basis der Outline vollständige Folieninhalte und Sprechernotizen. Welche Felder eine Folie füllt, bestimmt ihr Layout (Lernziele, Stichpunkte, Definition, Vergleich, Ablauf, Beispiel, Verständnisfrage, Code); die Regeln stehen in `LAYOUT_RULES` (`slides_content_validator.py`). Formeln schreibt die KI in LaTeX zwischen Dollarzeichen: Der Browser zeigt sie mit KaTeX (`FormattedText.tsx`), der PPTX-Export als bearbeitbare Formel (`formula_omml.py`). Lässt sich eine Formel nicht umwandeln, erscheint ihr Text. Mindestens 30 % der Inhaltsfolien enthalten ein konkretes Beispiel, Lernziele und Verständnisfragen zählen dabei nicht mit.

3. **SLIDES_IMPROVE-Stage:** Prüft Folien fachlich, sprachlich und didaktisch. Folienanzahl, Reihenfolge, Folientyp und Layout werden dabei nicht verändert.

Beim Bearbeiten eines Decks lässt sich eine einzelne Folie neu generieren. Dafür läuft nur **SLIDES_REVISE**: Die KI bekommt die Folie, die übrigen Folien ohne Notizen, die Unterlagen und auf Wunsch eine Anmerkung. Der Vorschlag wird nicht gespeichert, sondern geht direkt an den Browser. Erst das Speichern des Decks übernimmt ihn.

## 5. Validierung & Fehlerbehandlung

**Frontend-Validierung:**
- Echtzeit-Validierung der Eingabefelder
- Prüfung von Pflichtfeldern, Wertebereichen und Summen (z. B. Schwierigkeitsverteilung = 100 %)

**Backend-Validierung:**
- Pydantic-Modell-Validierung (automatisch in FastAPI)
- Request-Validator für Business-Regeln
- Stage-Validatoren für LLM-Responses
- Owner-Checks für alle Archiv-Endpunkte (403 bei fremdem Zugriff)

**Fehlerbehandlung:**
- Strukturierte Exception-Klassen (`AppError`, `PDFEncryptedError`, `UploadFileTooLargeError`, etc.)
- Automatische Retry-Logik bei Validierungsfehlern (max. 3 Versuche pro Stage)
- Fehlerfeedback wird in den nächsten Prompt-Versuch eingebunden

## 6. Aufbau des Frontends

### Schichten

Alle Pfade beziehen sich auf `frontend/src`. Jede Schicht verwendet nur die darunterliegenden:

| Schicht | Aufgabe | Beispiel |
|---|---|---|
| `pages/` | Setzt eine Seite aus Hooks und Komponenten zusammen, eine Datei pro Route | `pages/slides/SlidesGeneratePage.tsx` |
| `components/` | Zeigt an und meldet Eingaben nach oben, ruft kein `fetch` auf | `components/slides/SlidesPreview.tsx` |
| `hooks/` | Hält Zustand und Abläufe einer Seite | `hooks/slides/useSlidesGenerateForm.ts` |
| `validators/` | Prüft Formulare vor dem Absenden | `validators/slidesGenerateValidator.ts` |
| `services/` | Eine Datei pro API-Bereich, übersetzt zwischen Formular- und API-Feldern | `services/slidesApi.ts` |
| `services/apiClient.ts` | Setzt den Auth-Header, liest JSON und wirft die Fehlerklassen | `apiCall` |

`services/exportApi.ts` ruft `fetch` selbst auf, weil Exporte Dateien statt JSON liefern. Die Routen stehen in `App.tsx`. `ProtectedRoute` verlangt eine Anmeldung, `GuestRoute` leitet angemeldete Nutzer auf die Startseite.

### Contexts

**`context/AuthContext.tsx`** hält das JWT und speichert es im `localStorage` unter `authToken`. Beim Laden wird ein abgelaufener Token verworfen. Antwortet das Backend mit `401`, ruft `apiClient` das hier registrierte `logout` auf.

**`context/JobContext.tsx`** verfolgt den zuletzt gestarteten Job:

- `addJob` merkt sich Job-ID, Jobtyp und LV-Auswahl im `localStorage` unter `activeJobId`. Dadurch wird der Job nach einem Neuladen wieder aufgenommen.
- Alle zwei Sekunden wird `GET /api/jobs/{job_id}` abgefragt, bis der Job `completed` oder `failed` ist.
- Bei Netzwerk- und Serverfehlern läuft die Abfrage weiter und zeigt „Verbindung wird wiederhergestellt“. Nach 15 Fehlversuchen in Folge gilt der Job in der Oberfläche als fehlgeschlagen.
- Ein fertiger Job bleibt erhalten, bis das Ergebnis gespeichert oder geschlossen wird. `dismissJob` und das Abmelden entfernen ihn.

`JobStatusBar` zeigt den Stand auf allen Seiten. Die Hooks der Seiten lesen `activeJob` und übernehmen nur Ergebnisse ihres eigenen Jobtyps.

### Fehlerbehandlung

1. `error-handling/apiErrorParser.ts` macht aus der HTTP-Antwort einen `ApiError` mit Status und Fehlercode. Weitere Klassen wie `NetworkError` stehen in `AppErrors.ts`.
2. `error-handling/errorMappers.ts` übersetzt den Fehler in eine deutsche Meldung. Bekannte Codes des Backends stehen in `errorCodes.ts`, unbekannte bekommen eine allgemeine Meldung je Status.
3. Hooks speichern die Meldung, `ErrorBanner` zeigt sie an.

Fehler beim Rendern fängt `ErrorBoundary` in `layout/Layout.tsx` ab. Kopfzeile und Navigation bleiben dabei benutzbar.

### Dialoge und ungespeicherte Änderungen

`Modal` und `ConfirmDialog` verwenden `hooks/shared/useDialog.ts`: Der Fokus bleibt im Dialog und kehrt danach zum Auslöser zurück, Escape schließt nur den obersten Dialog, die Seite dahinter scrollt nicht. Neue Dialoge bauen auf einer der beiden Komponenten auf.

`hooks/shared/useUnsavedChanges.ts` fragt nach, bevor Änderungen durch einen Seitenwechsel oder das Schließen des Tabs verloren gehen. Der Hook nutzt `useBlocker` und braucht deshalb den Data-Router aus `index.tsx`. In Tests ersetzt ihn `test/DataRouter.tsx`.

### Styles

`styles/main.css` importiert alle Dateien. `base.css` enthält Farben, Abstände und Schriftgrößen als CSS-Variablen. `layout.css`, `forms.css`, `buttons.css`, `modal.css` und `shared.css` gelten überall, Dateien wie `slides.css` oder `archive.css` für einen Bereich. Neue Styles verwenden die Variablen, Regeln für schmale Fenster stehen in derselben Datei.

Das Textmarker-Gelb (`--color-marker`) kennzeichnet richtige Antworten und Belegzitate; auf dunkelblauem Grund setzt es als `--color-nav-accent` einzelne Symbole ab. Generierte und archivierte Fragen und Folien haben eigene Farben aus `result-colors.css`: Indigo für Aktionen, Grün statt Gelb für richtige Antworten und Belegzitate. Die Klasse `result-colors` setzen `Modal` mit `variant="result"` und die geöffnete Fragensammlung.

Das dunkle Design überschreibt dieselben Variablen in `base.css` unter `:root[data-theme='dark']`. Ohne eigene Auswahl gilt die Einstellung des Systems; das Skript in `index.html` setzt sie vor dem ersten Zeichnen, `hooks/shared/useTheme.ts` schaltet um und merkt sich die Auswahl im `localStorage`. Neue Farben brauchen deshalb einen hellen und einen dunklen Wert. Flächen mit weißem Text verwenden `--color-primary-fill`, Text und Rahmen `--color-primary`. Folien bleiben immer hell, weil sie so exportiert werden.

Jede Lehrveranstaltung hat eine feste Farbe aus `utils/courseColor.ts`, die nur als Punkt oder Folienkante neben dem Namen erscheint. Schatten haben nur Elemente, die über anderen liegen, etwa Menüs und Dialoge. Lange Formulare bestehen aus `FormSection`-Abschnitten.

Ab 1024px Breite steht die Navigation links, darunter öffnet sie sich über „Menü“ in der Kopfzeile. Neue Seiten kommen in `NAV_GROUPS` in `layout/Layout.tsx`; daraus entsteht auch der Fenstertitel.

### Beispiel: neue Seite „Statistik“

1. `types/statistics.ts`: Typen der API-Antwort
2. `services/statisticsApi.ts`: Aufruf über `apiCall`
3. `hooks/statistics/useStatistics.ts`: Laden, Ladezustand und Fehlermeldung über `getUserFriendlyMessage`
4. `components/statistics/`: Anzeige, falls sie nicht direkt in die Seite passt
5. `pages/statistics/StatisticsPage.tsx`: setzt Hook und Komponenten zusammen
6. Route in `App.tsx`, bei Bedarf in `ProtectedRoute`, und Eintrag in `NAV_GROUPS` in `layout/Layout.tsx`
7. `styles/statistics.css`, falls nötig, mit Import in `main.css`
8. Tests unter `test/` im passenden Unterordner

### Formeln

Formeln stehen in Fragen und Folien als LaTeX zwischen Dollarzeichen. Was als Formel zählt, legen `utils/formulaText.ts` und `backend/app/services/slide_text.py` gleich fest. `FormattedText` setzt sie mit KaTeX; beim Bearbeiten steht im Feld das LaTeX und bei Fragen darunter die Vorschau. PowerPoint bekommt bearbeitbare Formeln (`formula_omml.py`), Moodle die Schreibweise `\( … \)` und das PDF lesbaren Text wie `P(A ∩ B)/P(B)` (`formula_text.py`).

### `VITE_API_BASE`

Die Adresse des Backends **ohne** `/api`. Vite baut den Wert beim Build fest in das JavaScript ein, eine Änderung braucht deshalb einen neuen Build. Fehlt er, bricht `apiClient.ts` beim Laden ab.

| Umgebung | Wert | Gesetzt in |
|---|---|---|
| Entwicklung | `http://localhost:8000` | `docker-compose.yml` |
| Tests und CI | beliebige Testadresse, z. B. `http://ailv-test.invalid` | Kommandozeile bzw. Workflow |
| Produktion | `FRONTEND_BASE_URL`, da nginx `/api/` an das Backend weiterleitet | Build-Argument in `docker-compose.prod.yml` |

## 7. Anbieterwahl

Die Generate-Routen für Fragen und Folien lösen Anbieter und Modell gegen die Serverkonfiguration auf und speichern beide im JSON-Feld `Job.request_data`. `llm_selection.py` erstellt pro Auftrag einen Provider, den der Batch-Runner bis zu `run_stage` weiterreicht. Parallele Aufträge ändern deshalb keine globale Anbieterauswahl. `ollama_provider.py` spricht Ollamas `/api/generate` an und wandelt Verbindungs-, Timeout- und Antwortfehler in `LLMAPIError` um. Der Job-Runner meldet Fehler im Jobstatus.
