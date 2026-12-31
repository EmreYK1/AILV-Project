# Deployment

`docker-compose.prod.yml` startet die App mit HTTPS auf einem einzelnen Server.

```mermaid
flowchart LR
    B[Browser] -->|80, 443| C[Caddy]
    C --> N[nginx mit Frontend]
    N -->|/api/| A[Backend, 2 Worker]
    A --> D[(PostgreSQL)]
    A --> K[KI-Anbieter]
    A --> M[Mailserver]
```

Nur Caddy ist von außen erreichbar. Es holt das Zertifikat und erneuert es selbst.

## Voraussetzungen

- Linux-Server mit Docker und Compose v2
- Domain, die auf den Server zeigt
- Ports 80 und 443 von außen erreichbar
- Zugang zu einem Mailserver und einem KI-Anbieter

## Installieren

1. Repository klonen und `.env` aus `.env.example` anlegen.
2. Die [Pflichtangaben](configuration.md#pflichtangaben), den API-Key und diese Werte eintragen:

   ```dotenv
   FRONTEND_BASE_URL=https://ailv.example.com
   ALLOWED_ORIGINS=https://ailv.example.com
   POSTGRES_USER=ailv
   POSTGRES_PASSWORD=<Ausgabe von openssl rand -hex 32>
   POSTGRES_DB=aildb
   ENABLE_DOCS=false
   ```

   Das Datenbankpasswort steht später in einer URL. Zeichen wie `@`, `:` oder `/` darf es deshalb nicht enthalten.

3. Starten:

   ```bash
   docker compose -f docker-compose.prod.yml up --build -d
   ```

Beim ersten Start legt PostgreSQL Tabellen und Prompt-Vorlagen aus `db-init/` an. Beginnt `FRONTEND_BASE_URL` mit `http://`, läuft die App unverschlüsselt. Das ist nur für Tests gedacht.

## Prüfen

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs --tail 50 backend caddy
```

`db` und `backend` müssen `healthy` sein. Danach ein Konto registrieren, den Link in der Bestätigungsmail öffnen und eine kleine Generierung starten.

## Aktualisieren

1. [Datenbank sichern](#sichern-und-wiederherstellen).
2. Neuen Stand holen: `git pull`
3. Images bauen: `docker compose -f docker-compose.prod.yml build`
4. Backend anhalten: `docker compose -f docker-compose.prod.yml stop backend`
5. Neue Migrationen der Reihe nach einspielen, siehe [Datenbank](database.md#migrationen). Je Datei:

   ```bash
   docker compose -f docker-compose.prod.yml exec -T db \
     sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1' < db-migrations/NNN_name.up.sql
   ```

6. Starten: `docker compose -f docker-compose.prod.yml up -d`

Laufende Generierungen brechen dabei ab. Die App meldet das, danach lassen sie sich neu starten.

## Sichern und wiederherstellen

Alle Daten einschließlich der hochgeladenen PDFs liegen in PostgreSQL.

```bash
docker compose -f docker-compose.prod.yml exec -T db \
  sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' > backup.sql
```

Das Wiederherstellen ersetzt den aktuellen Stand:

```bash
docker compose -f docker-compose.prod.yml stop backend
docker compose -f docker-compose.prod.yml exec -T db \
  sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1' < backup.sql
docker compose -f docker-compose.prod.yml start backend
```

Eine Sicherung enthält Kontodaten. Sie gehört an einen geschützten Ort und nicht ins Repository.

`docker compose down -v` löscht die Volumes und damit alle Daten.
