# Sprint 6 – Abnahme im Produktions-Setup (#404)

## Ziel und Status

Geprüft wird das Zusammenspiel von nginx, Backend, Datenbank und Browser, das die Frontend-Tests in `jsdom` nicht abdecken.

**Durchführung:** 26.12.2026, Branch `innolab3/stabilisierung`, Commit `37ebec9` plus die Korrekturen aus dem Commit, der diese Datei enthält.

**Ergebnis:** Alle durchgeführten Fälle bestanden. Der Linux-Server und ein echtes KI-Modell sind noch offen (siehe „Nicht geprüft“).

## Umgebung

- `docker-compose.prod.yml` als eigenes Compose-Projekt mit leerer Datenbank unter Windows 11 und Docker Desktop, erreichbar über `http://localhost:8088`.
- Chromium 153 und Firefox 155 bei 1440 px, Chromium zusätzlich bei 390 px Breite. Die Browser wurden mit Playwright gesteuert.
- Die KI-Antworten kamen von einem simulierten, OpenAI-kompatiblen Dienst, die Mails gingen an einen lokalen Testserver. Damit ist der Ablauf geprüft, nicht die Qualität der KI-Antworten.

## Fälle

### A. Konto

| ID | Schritte | Erwartetes Ergebnis | Status |
| --- | --- | --- | --- |
| A1 | Registrieren, mit falschem und danach mit richtigem Passwort anmelden. | Falsches Passwort zeigt eine Meldung, richtiges führt in die Anwendung. | bestanden |
| A2 | Angemeldet einen Reset-Link anfordern, Link aus der Mail öffnen, neues Passwort setzen und damit anmelden. | Der Link zeigt auf die öffentliche Adresse. Nach dem Speichern erscheint der Login, das neue Passwort gilt. | bestanden nach Fix |
| A3 | Abmelden und danach `/archive` aufrufen. | Der Login erscheint. | bestanden |

### B. PDF-Upload

| ID | Datei | Erwartetes Ergebnis | Status |
| --- | --- | --- | --- |
| B1 | 54 KB | Text wird übernommen. | bestanden |
| B2 | 4,0 MB | Text wird übernommen. Vorher lehnte nginx mit `413` ab. | bestanden nach Fix |
| B3 | 5,20 Mio. Byte (knapp unter 5 MB) | Text wird übernommen. | bestanden nach Fix |
| B4 | 5,31 Mio. Byte (knapp über 5 MB) | Das Backend antwortet mit `upload_file_too_large`, die Oberfläche nennt die 5 MB. | bestanden nach Fix |
| B5 | 7,0 MB | nginx lehnt ab, die Oberfläche zeigt dieselbe Meldung. | bestanden |

### C. Fragen

| ID | Schritte | Erwartetes Ergebnis | Status |
| --- | --- | --- | --- |
| C1 | Mit PDF-Kontext vier Fragen aller Typen generieren, eine bearbeiten, speichern und als PDF, Klausur-PDF und Moodle-XML exportieren. | Vor dem Speichern ist der Export der bearbeiteten Fragen gesperrt. Danach enthält das Moodle-XML die Änderung, und beide PDFs lassen sich herunterladen. | bestanden nach Fix |
| C2 | Eine Frage im Archiv ändern und die Seite neu laden. | Die Änderung bleibt erhalten. | bestanden |

### D. Folien

| ID | Schritte | Erwartetes Ergebnis | Status |
| --- | --- | --- | --- |
| D1 | Fünf Folien mit Stichpunkten generieren, Titel ändern, speichern, als PPTX exportieren, im Archiv LV und Titel ändern, Deck löschen. | PPTX und Archiv enthalten die Änderungen. Das gelöschte Deck ist weg. | bestanden |
| D2 | Wie D1 mit Freitext, zusätzlich den Freitext ändern. | Wie D1, der geänderte Freitext steht im PPTX. | bestanden |
| D3 | Eine Folie mit sieben langen Stichpunkten bei 390, 800 und 1440 px in beiden Browsern anzeigen. | Der ganze Inhalt ist sichtbar. | bestanden nach Fix |

### E. Sammlung

| ID | Schritte | Erwartetes Ergebnis | Status |
| --- | --- | --- | --- |
| E1 | Archiv nach LV und Fragen nach Typ filtern. | Nur passende Einträge erscheinen, die Zähler stimmen. | bestanden |
| E2 | Einer Frage eine zweite LV zuordnen. | Beide LVs werden angezeigt. | bestanden |
| E3 | Zwei weitere Fragen generieren und übernehmen. | Die Sammlung wächst von vier auf sechs Fragen. | bestanden |
| E4 | Sammlung löschen und neu laden. | Sie erscheint nicht mehr. | bestanden |

### F. Neustart des Backends

| ID | Schritte | Erwartetes Ergebnis | Status |
| --- | --- | --- | --- |
| F1 | Während einer Generierung `docker restart` ausführen (Chromium, 1440 px). | Die Oberfläche meldet die Unterbrechung, eine neue Generierung funktioniert. | bestanden, Meldung nach 5 s |
| F2 | Wie F1 mit `docker kill` und späterem Start. | Wie F1. | bestanden, Meldung nach 6 s |

Bei 390 px entsteht auf den geprüften Seiten (Generierung, Archive, Sammlung, Lehrveranstaltungen) kein horizontaler Überlauf.

## Gefundene Fehler

Alle Fehler sind im selben Commit behoben, der betroffene Fall wurde danach wiederholt.

| Fall | Fehler | Korrektur |
| --- | --- | --- |
| B2–B4 | nginx lehnte Dateien über 1 MB ab. | `client_max_body_size 6m` in `frontend/nginx.conf` |
| A2 | Wer beim Zurücksetzen noch angemeldet war, landete auf der Startseite statt beim Login. | Abmelden in `useResetPasswordForm.ts` |
| C1 | Der Export im Fragendialog enthielt die generierte statt der bearbeiteten Fassung. | Export bis zum Speichern gesperrt, mit Hinweis (`GeneratePage.tsx`) |
| D1, E1 | Bei 390 px ragten Knöpfe aus dem Bild und waren nicht erreichbar. | Knopfleisten brechen um (`modal.css`, `archive.css`) |
| D3 | Die Folienvorschau schnitt lange Inhalte ab, bei 390 px fast vollständig. | Der Rahmen wächst mit dem Inhalt (`slides.css`) |
| Konfiguration | `OPENAI_BASE_URL` wurde im Produktions-Setup nicht an das Backend übergeben. | In `docker-compose.prod.yml` und `.env.example` ergänzt |

## Nicht geprüft

- [ ] Ablauf auf dem Linux-Server mit der öffentlichen Adresse und HTTPS
- [ ] Generierung mit einem echten KI-Modell im Produktions-Setup
- [ ] Mailversand über den echten SMTP-Server
- [ ] Import der Moodle-Datei in Moodle und Öffnen der PPTX in PowerPoint
- [ ] Schmale Fensterbreite in Firefox über alle Abläufe (nur D3)
